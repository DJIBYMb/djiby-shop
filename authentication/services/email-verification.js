"use strict";

const {
    createTokenService
}=require("./auth-token-service");

function createEmailVerification(db,mailer){

    const tokens=createTokenService(db);

    async function requestVerification(userId){

        const user=db.prepare(`

            SELECT id,email,email_verified

            FROM marketplace_users

            WHERE id=? AND status='active'

        `).get(userId);

        if(!user){

            return {accepted:true};

        }

        if(user.email_verified===1){

            return {accepted:true};

        }

        const token=tokens.issue(

            user.id,

            "verify_email"

        );

        await mailer.sendVerification(

            user.email,

            token

        );

        return {accepted:true};

    }

    function confirmVerification(token){

        return tokens.consume(

            token,

            "verify_email",

            userId=>{

                db.prepare(`

                    UPDATE marketplace_users

                    SET email_verified=1,

                        updated_at=unixepoch()

                    WHERE id=?

                `).run(userId);

                db.prepare(`

                    INSERT INTO marketplace_audit_logs

                    (user_id,action,target_type,target_id)

                    VALUES (?,'EMAIL_VERIFIED','user',?)

                `).run(userId,userId);

                return {verified:true};

            }

        );

    }

    return {

        requestVerification,

        confirmVerification

    };

}

module.exports={createEmailVerification};