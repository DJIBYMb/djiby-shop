"use strict";

const bcrypt=require("bcryptjs");

const crypto=require("node:crypto");

const config=require("../auth-config");

const {
    createTokenService
}=require("./auth-token-service");

const {
    createSessionService
}=require("./session-service");

const {
    decryptSecret
}=require("../crypto/encryption");

const {
    verifyCurrentStep,
    consumeStep
}=require("../crypto/totp-replay");

const {
    hashRecoveryCode
}=require("./recovery-codes");

function createMfaLoginService(db){

    const tokens=createTokenService(db);

    const sessions=createSessionService(db);

    const dummyHash=bcrypt.hashSync(

        crypto.randomBytes(32).toString("hex"),

        12

    );

    async function begin(email,password,deviceName){

        const normalized=typeof email==="string"

            ? email.trim().toLowerCase()

            : "";

        if(normalized.length>254 ||

           typeof password!=="string" ||

           Buffer.byteLength(password)>72){

            return null;

        }

        const user=db.prepare(`

            SELECT id,password_hash,status,email_verified

            FROM marketplace_users

            WHERE email=?

        `).get(normalized);

        const valid=await bcrypt.compare(

            password,

            user?.password_hash || dummyHash

        );

        if(!user || !valid ||

           user.status!=="active"){

            db.prepare(`

                INSERT INTO marketplace_login_history

                (user_id,event)

                VALUES (?,'failed')

            `).run(user?.id || null);

            return null;

        }

        return db.transaction(()=>{

            const current=db.prepare(`

                SELECT password_hash,status,email_verified

                FROM marketplace_users

                WHERE id=?

            `).get(user.id);

            if(!current ||

               current.status!=="active" ||

               current.password_hash!==user.password_hash){

                return null;

            }

            if(current.email_verified!==1){

                return {verificationRequired:true};

            }

            const admin=db.prepare(`

                SELECT user_id

                FROM marketplace_admin_accounts

                WHERE user_id=?

                AND status='active'

            `).get(user.id);

            const mfa=db.prepare(`

                SELECT enabled

                FROM marketplace_user_2fa

                WHERE user_id=?

            `).get(user.id);

            if(admin && mfa?.enabled!==1){

                return null;

            }

            if(mfa?.enabled===1){

                const challenge=tokens.issue(

                    user.id,

                    "login_2fa"

                );

                return {

                    mfaRequired:true,

                    challenge,

                    expiresIn:config.loginChallengeLifetime

                };

            }

            return sessions.createSession(

                user.id,

                {deviceName}

            );

        }).immediate();

    }

    async function complete(

        challenge,

        code,

        method="totp",

        deviceName

    ){

        if(!["totp","recovery"].includes(method)){

            return null;

        }

        const initial=tokens.findValid(

            challenge,

            "login_2fa"

        );

        if(!initial){

            return null;

        }

        const reserved=db.transaction(()=>{

            const row=tokens.findValid(

                challenge,

                "login_2fa"

            );

            if(!row){

                return null;

            }

            const mfa=db.prepare(`

                SELECT encrypted_secret

                FROM marketplace_user_2fa

                WHERE user_id=?

                AND enabled=1

            `).get(row.user_id);

            if(!mfa){

                return null;

            }

            const result=db.prepare(`

                UPDATE marketplace_auth_tokens

                SET attempts=attempts+1

                WHERE id=?

                AND used_at IS NULL

                AND expires_at>unixepoch()

                AND attempts<?

            `).run(

                row.id,

                config.maxChallengeAttempts

            );

            if(result.changes!==1){

                return null;

            }

            return {

                id:row.id,

                userId:row.user_id,

                encryptedSecret:mfa.encrypted_secret

            };

        }).immediate();

        if(!reserved){

            return null;

        }

        let step=null;

        let recoveryHash=null;

        if(method==="totp"){

            const secret=decryptSecret(

                reserved.encryptedSecret,

                "user:"+reserved.userId+":totp"

            );

            step=await verifyCurrentStep(

                secret,

                code

            );

        }else{

            try{

                recoveryHash=hashRecoveryCode(code);

            }catch{

                recoveryHash=null;

            }

        }

        return db.transaction(()=>{

            const row=db.prepare(`

                SELECT t.id,t.user_id

                FROM marketplace_auth_tokens t

                JOIN marketplace_users u

                ON u.id=t.user_id

                JOIN marketplace_user_2fa m

                ON m.user_id=t.user_id

                WHERE t.id=?

                AND t.purpose='login_2fa'

                AND t.used_at IS NULL

                AND t.expires_at>unixepoch()

                AND u.status='active'

                AND u.email_verified=1

                AND m.enabled=1

                AND m.encrypted_secret=?

            `).get(

                reserved.id,

                reserved.encryptedSecret

            );

            if(!row){

                return null;

            }

            let accepted=false;

            if(method==="totp" && step!==null){

                accepted=consumeStep(

                    db,

                    row.user_id,

                    step,

                    reserved.encryptedSecret

                );

            }

            if(method==="recovery" && recoveryHash){

                const admin=db.prepare(`

                    SELECT user_id

                    FROM marketplace_admin_accounts

                    WHERE user_id=?

                    AND status='active'

                `).get(row.user_id);

                if(!admin){

                    const result=db.prepare(`

                        UPDATE marketplace_recovery_codes

                        SET used_at=unixepoch()

                        WHERE user_id=?

                        AND code_hash=?

                        AND used_at IS NULL

                    `).run(

                        row.user_id,

                        recoveryHash

                    );

                    accepted=result.changes===1;

                }

            }

            if(!accepted){

                db.prepare(`

                    INSERT INTO marketplace_login_history

                    (user_id,event)

                    VALUES (?,'2fa_failed')

                `).run(row.user_id);

                return null;

            }

            const consumed=db.prepare(`

                UPDATE marketplace_auth_tokens

                SET used_at=unixepoch()

                WHERE id=?

                AND used_at IS NULL

            `).run(row.id);

            if(consumed.changes!==1){

                throw new Error("Challenge indisponible");

            }

            return sessions.createSession(

                row.user_id,

                {

                    deviceName,

                    mfaVerified:true

                }

            );

        }).immediate();

    }

    return {begin,complete};

}

module.exports={createMfaLoginService};