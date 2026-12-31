"use strict";

const bcrypt=require("bcryptjs");

const crypto=require("node:crypto");

const config=require("../auth-config");

const {
    createTokenService
}=require("./auth-token-service");

function createPasswordService(db,mailer){

    const tokens=createTokenService(db);

    const dummyHash=bcrypt.hashSync(

        crypto.randomBytes(32).toString("hex"),

        12

    );

    function validatePassword(password,confirmation){

        if(typeof password!=="string" ||

           password.length<config.passwordMinLength ||

           Buffer.byteLength(password)>config.passwordMaxBytes){

            throw new Error("Mot de passe invalide");

        }

        if(password!==confirmation){

            throw new Error("Confirmation incorrecte");

        }

    }

    async function requestReset(email){

        const normalized=

            typeof email==="string"

            ? email.trim().toLowerCase()

            : "";

        if(normalized.length>254 ||
           !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)){

            return {accepted:true};

        }

        const user=db.prepare(`

            SELECT id,email

            FROM marketplace_users

            WHERE email=?

            AND status='active'

            AND email_verified=1

        `).get(normalized);

        if(user){

            const token=tokens.issue(

                user.id,

                "reset_password"

            );

            await mailer.sendPasswordReset(

                user.email,

                token

            );

        }

        return {accepted:true};

    }

    function applyPassword(userId,passwordHash){

        // Annuler les activations MFA non confirmees.
        // Ne jamais supprimer une MFA deja active.

        db.prepare(`
            DELETE FROM marketplace_user_2fa
            WHERE user_id=?
            AND enabled=0
        `).run(userId);


        db.prepare(`

            UPDATE marketplace_users

            SET password_hash=?,

                updated_at=unixepoch()

            WHERE id=?

        `).run(passwordHash,userId);

        db.prepare(`

            DELETE FROM marketplace_sessions

            WHERE user_id=?

        `).run(userId);

        db.prepare(`

            UPDATE marketplace_auth_tokens

            SET used_at=unixepoch()

            WHERE user_id=?

            AND used_at IS NULL

            AND purpose IN (

                'reset_password',

                'login_2fa'

            )

        `).run(userId);

        db.prepare(`

            INSERT INTO marketplace_login_history

            (user_id,event)

            VALUES (?,'password_changed')

        `).run(userId);

        db.prepare(`

            INSERT INTO marketplace_audit_logs

            (user_id,action,target_type,target_id)

            VALUES (?,'PASSWORD_CHANGED','user',?)

        `).run(userId,userId);

        return {changed:true};

    }

    async function resetPassword(token,password,confirmation){

        validatePassword(password,confirmation);

        if(!tokens.findValid(token,"reset_password")){

            return null;

        }

        const hash=await bcrypt.hash(password,12);

        return tokens.consume(

            token,

            "reset_password",

            userId=>applyPassword(userId,hash)

        );

    }

    async function changePassword(

        userId,

        currentPassword,

        newPassword,

        confirmation

    ){

        validatePassword(newPassword,confirmation);

        if(typeof currentPassword!=="string" ||

           Buffer.byteLength(currentPassword)>72){

            return null;

        }

        const user=db.prepare(`

            SELECT id,password_hash

            FROM marketplace_users

            WHERE id=? AND status='active'

        `).get(userId);

        const valid=await bcrypt.compare(

            currentPassword,

            user?.password_hash || dummyHash

        );

        if(!user || !valid){

            return null;

        }

        const hash=await bcrypt.hash(newPassword,12);

        return db.transaction(()=>{

            const current=db.prepare(`

                SELECT password_hash,status

                FROM marketplace_users

                WHERE id=?

            `).get(userId);

            if(!current ||

               current.status!=="active" ||

               current.password_hash!==user.password_hash){

                return null;

            }

            return applyPassword(userId,hash);

        }).immediate();

    }

    return {

        validatePassword,

        requestReset,

        resetPassword,

        changePassword

    };

}

module.exports={createPasswordService};