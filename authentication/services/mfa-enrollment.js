"use strict";

const bcrypt=require("bcryptjs");

const config=require("../auth-config");

const {
    createEnrollment
}=require("./totp-service");

const {
    encryptSecret,
    decryptSecret
}=require("../crypto/encryption");

const {
    verifyCurrentStep
}=require("../crypto/totp-replay");

const {
    generateRecoveryCodes,
    hashRecoveryCode
}=require("./recovery-codes");

function createMfaEnrollmentService(db){

    function context(userId){

        return "user:"+userId+":totp";

    }

    async function begin(userId,password){

        if(typeof password!=="string" ||
           Buffer.byteLength(password)>72){

            return null;

        }

        const user=db.prepare(`

            SELECT id,email,password_hash

            FROM marketplace_users

            WHERE id=?

            AND status='active'

            AND email_verified=1

        `).get(userId);

        if(!user ||

           !await bcrypt.compare(
               password,user.password_hash
           )){

            return null;

        }

        const enrollment=await createEnrollment(
            user.email
        );

        const encrypted=encryptSecret(

            enrollment.secret,

            context(userId)

        );

        return db.transaction(()=>{

            const current=db.prepare(`

                SELECT password_hash,status,email_verified

                FROM marketplace_users

                WHERE id=?

            `).get(userId);

            if(!current ||

               current.status!=="active" ||

               current.email_verified!==1 ||

               current.password_hash!==user.password_hash){

                return null;

            }

            const existing=db.prepare(`

                SELECT enabled

                FROM marketplace_user_2fa

                WHERE user_id=?

            `).get(userId);

            if(existing?.enabled===1){

                return null;

            }

            db.prepare(`

                INSERT INTO marketplace_user_2fa

                (
                    user_id,
                    encrypted_secret,
                    enabled,
                    enrollment_expires_at
                )

                VALUES (?,?,0,unixepoch()+?)

                ON CONFLICT(user_id) DO UPDATE SET

                    encrypted_secret=excluded.encrypted_secret,

                    enrollment_expires_at=
                        excluded.enrollment_expires_at,

                    last_used_step=NULL

                WHERE marketplace_user_2fa.enabled=0

            `).run(

                userId,

                encrypted,

                config.enrollmentLifetime

            );

            return {

                qr:enrollment.qr,

                uri:enrollment.uri,

                expiresIn:config.enrollmentLifetime

            };

        }).immediate();

    }

    async function confirm(userId,code){

        const row=db.prepare(`

            SELECT m.encrypted_secret

            FROM marketplace_user_2fa m

            JOIN marketplace_users u

            ON u.id=m.user_id

            WHERE m.user_id=?

            AND m.enabled=0

            AND m.enrollment_expires_at>unixepoch()

            AND u.status='active'

            AND u.email_verified=1

        `).get(userId);

        if(!row){

            return null;

        }

        const secret=decryptSecret(

            row.encrypted_secret,

            context(userId)

        );

        const step=await verifyCurrentStep(

            secret,code

        );

        if(step===null){

            return null;

        }

        return db.transaction(()=>{

            const currentStep=Math.floor(

                Date.now()/1000/config.totpPeriod

            );

            if(step!==currentStep){

                return null;

            }

            const result=db.prepare(`

                UPDATE marketplace_user_2fa

                SET enabled=1,

                    enabled_at=unixepoch(),

                    enrollment_expires_at=NULL,

                    last_used_step=?

                WHERE user_id=?

                AND enabled=0

                AND encrypted_secret=?

                AND enrollment_expires_at>unixepoch()

                AND EXISTS (

                    SELECT 1

                    FROM marketplace_users

                    WHERE id=?

                    AND status='active'

                    AND email_verified=1

                )

            `).run(

                step,

                userId,

                row.encrypted_secret,

                userId

            );

            if(result.changes!==1){

                return null;

            }

            db.prepare(`

                DELETE FROM marketplace_recovery_codes

                WHERE user_id=?

            `).run(userId);

            const codes=generateRecoveryCodes();

            const insert=db.prepare(`

                INSERT INTO marketplace_recovery_codes

                (user_id,code_hash)

                VALUES (?,?)

            `);

            for(const recoveryCode of codes){

                insert.run(

                    userId,

                    hashRecoveryCode(recoveryCode)

                );

            }

            db.prepare(`

                DELETE FROM marketplace_sessions

                WHERE user_id=?

            `).run(userId);

            db.prepare(`

                UPDATE marketplace_auth_tokens

                SET used_at=unixepoch()

                WHERE user_id=?

                AND purpose='login_2fa'

                AND used_at IS NULL

            `).run(userId);

            db.prepare(`

                INSERT INTO marketplace_audit_logs

                (user_id,action,target_type,target_id)

                VALUES (?,'MFA_ENABLED','user',?)

            `).run(userId,userId);

            return {

                enabled:true,

                recoveryCodes:codes,

                reconnectRequired:true

            };

        }).immediate();

    }

    function status(userId){

        const row=db.prepare(`

            SELECT enabled,enabled_at

            FROM marketplace_user_2fa

            WHERE user_id=?

        `).get(userId);

        const remaining=db.prepare(`

            SELECT COUNT(*) AS count

            FROM marketplace_recovery_codes

            WHERE user_id=?

            AND used_at IS NULL

        `).get(userId).count;

        return {

            enabled:row?.enabled===1,

            enabledAt:row?.enabled_at || null,

            recoveryCodesRemaining:remaining

        };

    }

    return {begin,confirm,status};

}

module.exports={createMfaEnrollmentService};