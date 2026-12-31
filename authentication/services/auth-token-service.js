"use strict";

const config=require("../auth-config");

const {
    generateToken,
    hashToken
}=require("../crypto/tokens");

const lifetimes=Object.freeze({

    verify_email:config.verificationLifetime,

    reset_password:config.passwordResetLifetime,

    login_2fa:config.loginChallengeLifetime

});

function createTokenService(db){

    function issue(userId,purpose){

        if(!Number.isSafeInteger(userId) ||
           userId<1 ||
           !Object.hasOwn(lifetimes,purpose)){

            throw new Error("Parametres invalides");

        }

        return db.transaction(()=>{

            const user=db.prepare(`

                SELECT id
                FROM marketplace_users
                WHERE id=? AND status='active'

            `).get(userId);

            if(!user){

                throw new Error("Compte indisponible");

            }

            const token=generateToken();

            db.prepare(`

                UPDATE marketplace_auth_tokens

                SET used_at=unixepoch()

                WHERE user_id=?
                AND purpose=?
                AND used_at IS NULL

            `).run(userId,purpose);

            db.prepare(`

                INSERT INTO marketplace_auth_tokens

                (user_id,purpose,token_hash,expires_at)

                VALUES (?,?,?,unixepoch()+?)

            `).run(

                userId,

                purpose,

                hashToken(token),

                lifetimes[purpose]

            );

            return token;

        }).immediate();

    }

    function findValid(token,purpose){

        if(typeof token!=="string" ||
           !/^[a-f0-9]{64}$/.test(token) ||
           !Object.hasOwn(lifetimes,purpose)){

            return null;

        }

        return db.prepare(`

            SELECT t.id,t.user_id,t.expires_at,t.attempts

            FROM marketplace_auth_tokens t

            JOIN marketplace_users u
            ON u.id=t.user_id

            WHERE t.token_hash=?
            AND t.purpose=?
            AND t.used_at IS NULL
            AND t.expires_at>unixepoch()
            AND t.attempts<?
            AND u.status='active'

        `).get(

            hashToken(token),

            purpose,

            config.maxChallengeAttempts

        ) || null;

    }

    function consume(token,purpose,action){

        if(typeof action!=="function"){

            throw new Error("Action obligatoire");

        }

        if(purpose==="login_2fa"){

            throw new Error("Challenge MFA reserve");

        }

        return db.transaction(()=>{

            const row=findValid(token,purpose);

            if(!row){

                return null;

            }

            const result=db.prepare(`

                UPDATE marketplace_auth_tokens

                SET used_at=unixepoch()

                WHERE id=?
                AND used_at IS NULL
                AND expires_at>unixepoch()

            `).run(row.id);

            if(result.changes!==1){

                return null;

            }

            const value=action(row.user_id);

            if(value && typeof value.then==="function"){

                throw new Error("Action asynchrone interdite");

            }

            return value;

        }).immediate();

    }

    function cleanup(){

        return db.prepare(`

            DELETE FROM marketplace_auth_tokens

            WHERE expires_at<unixepoch()-86400

            OR (
                used_at IS NOT NULL
                AND used_at<unixepoch()-86400
            )

        `).run().changes;

    }

    return {

        issue,

        findValid,

        consume,

        cleanup

    };

}

module.exports={createTokenService};