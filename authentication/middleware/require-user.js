"use strict";

const {hashToken}=require("../crypto/tokens");

function createRequireUser(db){

    return function requireUser(req,res,next){

        const authorization=req.headers.authorization;

        if(typeof authorization!=="string" ||
           !/^Bearer [a-f0-9]{64}$/.test(authorization)){

            return res.status(401).json({
                error:"Connexion requise"
            });

        }

        const token=authorization.slice(7);

        const user=db.prepare(`

            SELECT

                u.id,
                u.first_name,
                u.last_name,
                u.email,
                u.email_verified,
                s.id AS session_id,
                s.mfa_verified_at

            FROM marketplace_sessions s

            JOIN marketplace_users u
                ON u.id=s.user_id

            LEFT JOIN marketplace_user_2fa m
                ON m.user_id=u.id

            LEFT JOIN marketplace_admin_accounts a
                ON a.user_id=u.id

            WHERE s.token_hash=?

            AND s.expires_at>unixepoch()

            AND u.status='active'

            AND u.email_verified=1

            AND s.created_at<=unixepoch()

            AND (
                s.mfa_verified_at IS NULL
                OR (
                    typeof(s.mfa_verified_at)='integer'
                    AND s.mfa_verified_at>=s.created_at
                    AND s.mfa_verified_at<=unixepoch()
                )
            )

            AND (

                COALESCE(m.enabled,0)=0

                OR s.mfa_verified_at IS NOT NULL

            )

            AND (

                COALESCE(a.status,'disabled')<>'active'

                OR (

                    m.enabled=1

                    AND s.mfa_verified_at IS NOT NULL

                    AND s.created_at>unixepoch()-3600

                )

            )

        `).get(hashToken(token));

        if(!user){

            return res.status(401).json({
                error:"Session invalide"
            });

        }

        req.user=user;
        req.authToken=token;
        req.tokenHash=hashToken(token);

        db.prepare(`

            UPDATE marketplace_sessions

            SET last_seen_at=unixepoch()

            WHERE id=?

            AND (

                last_seen_at IS NULL

                OR last_seen_at<unixepoch()-60

            )

        `).run(user.session_id);

        next();

    };

}

module.exports={createRequireUser};