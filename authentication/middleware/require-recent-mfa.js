"use strict";

const MAX_MFA_AGE=300;

function createRequireRecentMfa(db){

    return function requireRecentMfa(req,res,next){

        const identity=req.marketplaceAdmin;

        if(!identity ||
           !Number.isSafeInteger(identity.userId) ||
           !Number.isSafeInteger(identity.sessionId)){

            return res.status(403).json({
                error:"Authentification administrative obligatoire"
            });

        }

        const now=Math.floor(Date.now()/1000);

        const session=db.prepare(`
            SELECT
                s.id,
                s.user_id,
                s.created_at,
                s.expires_at,
                s.mfa_verified_at
            FROM marketplace_sessions s
            JOIN marketplace_users u
                ON u.id=s.user_id
            JOIN marketplace_admin_accounts a
                ON a.user_id=u.id
            JOIN marketplace_user_2fa m
                ON m.user_id=u.id
            WHERE s.id=?
            AND s.user_id=?
            AND s.expires_at>?
            AND u.status='active'
            AND u.email_verified=1
            AND a.status='active'
            AND m.enabled=1
        `).get(
            identity.sessionId,
            identity.userId,
            now
        );

        if(!session){

            return res.status(403).json({
                error:"Session administrative invalide"
            });

        }

        const verified=session.mfa_verified_at;

        if(!Number.isSafeInteger(verified) ||
           verified<session.created_at ||
           verified>now ||
           now-verified>MAX_MFA_AGE){

            return res.status(403).json({

                error:"Reconnectez-vous avec votre code Authenticator.",

                code:"RECENT_MFA_REQUIRED",

                maxAge:MAX_MFA_AGE

            });

        }

        next();

    };

}

module.exports={
    createRequireRecentMfa,
    MAX_MFA_AGE
};