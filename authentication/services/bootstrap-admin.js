"use strict";

const {
    permissionsFor
}=require("./admin-permissions");

function bootstrapSuperAdmin(db,userId){

    if(!Number.isSafeInteger(userId) || userId<1){

        return null;

    }

    return db.transaction(()=>{

        const existing=db.prepare(`

            SELECT COUNT(*) AS count

            FROM marketplace_admin_accounts

        `).get().count;

        if(existing!==0){

            return null;

        }

        const user=db.prepare(`

            SELECT u.id,u.email

            FROM marketplace_users u

            JOIN marketplace_user_2fa m

                ON m.user_id=u.id

            WHERE u.id=?

            AND u.status='active'

            AND u.email_verified=1

            AND m.enabled=1

            AND m.enabled_at IS NOT NULL

        `).get(userId);

        if(!user){

            return null;

        }

        db.prepare(`

            INSERT INTO marketplace_admin_accounts

            (user_id,role,status)

            VALUES (?,'super_admin','active')

        `).run(userId);

        const insertPermission=db.prepare(`

            INSERT INTO marketplace_admin_permissions

            (user_id,permission)

            VALUES (?,?)

        `);

        for(const permission of permissionsFor("super_admin")){

            insertPermission.run(userId,permission);

        }

        db.prepare(`

            DELETE FROM marketplace_sessions

            WHERE user_id=?

        `).run(userId);

        db.prepare(`

            UPDATE marketplace_auth_tokens

            SET used_at=unixepoch()

            WHERE user_id=?

            AND used_at IS NULL

        `).run(userId);

        db.prepare(`

            INSERT INTO marketplace_audit_logs

            (user_id,action,target_type,target_id)

            VALUES (NULL,'SUPER_ADMIN_BOOTSTRAPPED','admin',?)

        `).run(userId);

        return {

            userId,

            role:"super_admin",

            status:"active",

            reconnectRequired:true

        };

    }).immediate();

}

module.exports={bootstrapSuperAdmin};