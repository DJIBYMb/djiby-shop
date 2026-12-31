"use strict";

const config=require("../auth-config");

const {
    hashToken
}=require("../crypto/tokens");

const {
    validPermission,

    roleAllows,

    permissionsFor
}=require("./admin-permissions");

function createAdminAccess(db){

    function authenticate(token){

        if(typeof token!=="string" ||

           !/^[a-f0-9]{64}$/.test(token)){

            return null;

        }

        const row=db.prepare(`

            SELECT

                u.id,

                u.email,

                a.role,

                s.id AS session_id,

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

            WHERE s.token_hash=?

            AND s.expires_at>unixepoch()

            AND s.created_at>unixepoch()-?

            AND s.mfa_verified_at IS NOT NULL

            AND s.mfa_verified_at>=s.created_at

            AND s.mfa_verified_at<=unixepoch()

            AND u.status='active'

            AND u.email_verified=1

            AND a.status='active'

            AND m.enabled=1

        `).get(

            hashToken(token),

            config.adminSessionLifetime

        );

        if(!row){

            return null;

        }

        return {

            userId:row.id,

            email:row.email,

            role:row.role,

            sessionId:row.session_id,

            permissions:permissionsFor(row.role)

        };

    }

    function authorize(token,permission){

        if(!validPermission(permission)){

            return null;

        }

        const admin=authenticate(token);

        if(!admin ||

           !roleAllows(admin.role,permission)){

            return null;

        }

        return admin;

    }

    return {authenticate,authorize};

}

module.exports={createAdminAccess};