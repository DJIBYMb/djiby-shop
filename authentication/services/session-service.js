"use strict";

const config=require("../auth-config");

const {
    generateToken,
    hashToken
}=require("../crypto/tokens");

function createSessionService(db){

    function createSession(userId,options={}){

        return db.transaction(()=>{

            const user=db.prepare(`

                SELECT id,status

                FROM marketplace_users

                WHERE id=?

            `).get(userId);

            if(!user || user.status!=="active"){

                throw new Error("Compte indisponible");

            }

            const admin=db.prepare(`

                SELECT user_id

                FROM marketplace_admin_accounts

                WHERE user_id=? AND status='active'

            `).get(userId);

            const mfa=db.prepare(`

                SELECT enabled

                FROM marketplace_user_2fa

                WHERE user_id=?

            `).get(userId);

            if((admin || mfa?.enabled===1) &&
               options.mfaVerified!==true){

                throw new Error("Double authentification requise");

            }

            if(admin && mfa?.enabled!==1){

                throw new Error("MFA administrateur obligatoire");

            }

            const token=generateToken();

            const lifetime=admin

                ? config.adminSessionLifetime

                : config.sessionLifetime;

            const now=Math.floor(Date.now()/1000);

            const device=String(

                options.deviceName || "Appareil inconnu"

            ).slice(0,120);

            const result=db.prepare(`

                INSERT INTO marketplace_sessions

                (
                    user_id,
                    token_hash,
                    expires_at,
                    device_name,
                    last_seen_at,
                    mfa_verified_at
                )

                VALUES (?,?,?,?,?,?)

            `).run(

                userId,

                hashToken(token),

                now+lifetime,

                device,

                now,

                options.mfaVerified===true ? now : null

            );

            db.prepare(`

                INSERT INTO marketplace_login_history

                (user_id,event,device_name)

                VALUES (?,'success',?)

            `).run(userId,device);

            return {

                token,

                sessionId:Number(result.lastInsertRowid),

                expiresAt:now+lifetime

            };

        }).immediate();

    }

    function listSessions(userId,currentToken){

        const currentHash=

            typeof currentToken==="string" &&
            /^[a-f0-9]{64}$/.test(currentToken)

            ? hashToken(currentToken)

            : "";

        return db.prepare(`

            SELECT id,device_name,created_at,

                expires_at,last_seen_at,

                CASE WHEN token_hash=?

                THEN 1 ELSE 0 END AS current

            FROM marketplace_sessions

            WHERE user_id=?

            AND expires_at>unixepoch()

            ORDER BY created_at DESC,id DESC

        `).all(currentHash,userId);

    }

    function revokeSession(userId,sessionId){

        return db.transaction(()=>{

            const result=db.prepare(`

                DELETE FROM marketplace_sessions

                WHERE id=? AND user_id=?

            `).run(sessionId,userId);

            if(result.changes===1){

                db.prepare(`

                    INSERT INTO marketplace_login_history

                    (user_id,event)

                    VALUES (?,'session_revoked')

                `).run(userId);

            }

            return result.changes===1;

        }).immediate();

    }

    function revokeAll(userId){

        return db.transaction(()=>{

            const result=db.prepare(`

                DELETE FROM marketplace_sessions

                WHERE user_id=?

            `).run(userId);

            db.prepare(`

                INSERT INTO marketplace_login_history

                (user_id,event)

                VALUES (?,'session_revoked')

            `).run(userId);

            return result.changes;

        }).immediate();

    }

    function touchSession(userId,token){

        if(typeof token!=="string" ||
           !/^[a-f0-9]{64}$/.test(token)){

            return false;

        }

        const result=db.prepare(`

            UPDATE marketplace_sessions

            SET last_seen_at=unixepoch()

            WHERE user_id=?

            AND token_hash=?

            AND expires_at>unixepoch()

            AND (
                last_seen_at IS NULL
                OR last_seen_at<unixepoch()-60
            )

        `).run(userId,hashToken(token));

        return result.changes===1;

    }

    function history(userId){

        return db.prepare(`

            SELECT id,event,device_name,created_at

            FROM marketplace_login_history

            WHERE user_id=?

            ORDER BY id DESC

            LIMIT 100

        `).all(userId);

    }

    function cleanup(){

        return db.prepare(`

            DELETE FROM marketplace_sessions

            WHERE expires_at<=unixepoch()

        `).run().changes;

    }

    return {

        createSession,

        listSessions,

        revokeSession,

        revokeAll,

        touchSession,

        history,

        cleanup

    };

}

module.exports={createSessionService};