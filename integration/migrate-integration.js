"use strict";

const migrateAuth=require(
    "../authentication/database/migrate-auth"
);

const migrateAbuse=require(
    "../authentication/database/migrate-abuse"
);

function migrateIntegration(db){

    db.transaction(()=>{

        migrateAuth(db);
        migrateAbuse(db);

        db.exec(`

            CREATE TRIGGER IF NOT EXISTS
                protect_marketplace_super_admin

            BEFORE UPDATE OF status
            ON marketplace_users

            WHEN NEW.status<>'active'
            AND EXISTS(

                SELECT 1
                FROM marketplace_admin_accounts

                WHERE user_id=OLD.id
                AND role='super_admin'

            )

            BEGIN

                SELECT RAISE(
                    ABORT,
                    'SUPER_ADMIN_PROTECTED'
                );

            END;

            CREATE TRIGGER IF NOT EXISTS
                protect_marketplace_super_admin_delete

            BEFORE DELETE
            ON marketplace_users

            WHEN EXISTS(

                SELECT 1
                FROM marketplace_admin_accounts

                WHERE user_id=OLD.id
                AND role='super_admin'

            )

            BEGIN

                SELECT RAISE(
                    ABORT,
                    'SUPER_ADMIN_PROTECTED'
                );

            END;

        `);

        const integrity=db.pragma(
            "integrity_check",
            {simple:true}
        );

        const errors=db.pragma(
            "foreign_key_check"
        );

        if(integrity!=="ok" || errors.length!==0){

            throw new Error(
                "Migration integration invalide"
            );

        }

    }).immediate();

}

module.exports={migrateIntegration};