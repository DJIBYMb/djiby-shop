"use strict";

const {
    validRole,

    permissionsFor
}=require("./admin-permissions");

const {
    createAdminAccess
}=require("./admin-access");

function createAdminManagement(db){

    const access=createAdminAccess(db);

    function invalidateAccess(userId){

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

    }

    function audit(actorId,action,targetId){

        db.prepare(`

            INSERT INTO marketplace_audit_logs

            (user_id,action,target_type,target_id)

            VALUES (?,?,'admin',?)

        `).run(actorId,action,targetId);

    }

    function eligibleUser(userId){

        return db.prepare(`

            SELECT u.id

            FROM marketplace_users u

            JOIN marketplace_user_2fa m

                ON m.user_id=u.id

            WHERE u.id=?

            AND u.status='active'

            AND u.email_verified=1

            AND m.enabled=1

        `).get(userId);

    }

    function savePermissions(userId,role){

        db.prepare(`

            DELETE FROM marketplace_admin_permissions

            WHERE user_id=?

        `).run(userId);

        const insert=db.prepare(`

            INSERT INTO marketplace_admin_permissions

            (user_id,permission)

            VALUES (?,?)

        `);

        for(const permission of permissionsFor(role)){

            insert.run(userId,permission);

        }

    }

    function assign(token,userId,role){

        if(!Number.isSafeInteger(userId) ||

           userId<1 ||

           !validRole(role)){

            return null;

        }

        return db.transaction(()=>{

            const actor=access.authorize(

                token,"admins.manage"

            );

            if(!actor ||

               actor.role!=="super_admin" ||

               actor.userId===userId ||

               !eligibleUser(userId)){

                return null;

            }

            const existing=db.prepare(`

                SELECT role,status

                FROM marketplace_admin_accounts

                WHERE user_id=?

            `).get(userId);

            if(existing?.role==="super_admin"){

                return null;

            }

            db.prepare(`

                INSERT INTO marketplace_admin_accounts

                (user_id,role,status)

                VALUES (?,?,'active')

                ON CONFLICT(user_id) DO UPDATE SET

                    role=excluded.role,

                    status='active'

            `).run(userId,role);

            savePermissions(userId,role);

            invalidateAccess(userId);

            audit(

                actor.userId,

                "ADMIN_ROLE_ASSIGNED",

                userId

            );

            return {

                userId,

                role,

                status:"active"

            };

        }).immediate();

    }

    function disable(token,userId){

        if(!Number.isSafeInteger(userId) ||

           userId<1){

            return null;

        }

        return db.transaction(()=>{

            const actor=access.authorize(

                token,"admins.manage"

            );

            if(!actor ||

               actor.role!=="super_admin" ||

               actor.userId===userId){

                return null;

            }

            const result=db.prepare(`

                UPDATE marketplace_admin_accounts

                SET status='disabled'

                WHERE user_id=?

                AND status='active'

                AND role<>'super_admin'

            `).run(userId);

            if(result.changes!==1){

                return null;

            }

            invalidateAccess(userId);

            audit(

                actor.userId,

                "ADMIN_DISABLED",

                userId

            );

            return {disabled:true};

        }).immediate();

    }

    function list(token){

        const actor=access.authorize(

            token,"admins.manage"

        );

        if(!actor){

            return null;

        }

        return db.prepare(`

            SELECT

                a.user_id,

                u.email,

                a.role,

                a.status,

                a.created_at

            FROM marketplace_admin_accounts a

            JOIN marketplace_users u

                ON u.id=a.user_id

            ORDER BY a.created_at DESC

            LIMIT 200

        `).all();

    }

    return {assign,disable,list};

}

module.exports={createAdminManagement};