"use strict";

module.exports=function migrateAuth(db){

    db.transaction(()=>{

        db.exec(`

            CREATE TABLE IF NOT EXISTS marketplace_auth_tokens (

                id INTEGER PRIMARY KEY AUTOINCREMENT,

                user_id INTEGER NOT NULL
                    REFERENCES marketplace_users(id)
                    ON DELETE CASCADE,

                purpose TEXT NOT NULL CHECK(
                    purpose IN (
                        'verify_email',
                        'reset_password',
                        'login_2fa'
                    )
                ),

                token_hash TEXT NOT NULL UNIQUE,

                expires_at INTEGER NOT NULL,

                used_at INTEGER,

                attempts INTEGER NOT NULL DEFAULT 0
                    CHECK(attempts>=0),

                created_at INTEGER NOT NULL
                    DEFAULT (unixepoch())

            );

            CREATE TABLE IF NOT EXISTS marketplace_user_2fa (

                user_id INTEGER PRIMARY KEY
                    REFERENCES marketplace_users(id)
                    ON DELETE CASCADE,

                encrypted_secret TEXT NOT NULL,

                enabled INTEGER NOT NULL DEFAULT 0
                    CHECK(enabled IN (0,1)),

                enrollment_expires_at INTEGER,

                last_used_step INTEGER,

                created_at INTEGER NOT NULL
                    DEFAULT (unixepoch()),

                enabled_at INTEGER

            );

            CREATE TABLE IF NOT EXISTS marketplace_recovery_codes (

                id INTEGER PRIMARY KEY AUTOINCREMENT,

                user_id INTEGER NOT NULL
                    REFERENCES marketplace_users(id)
                    ON DELETE CASCADE,

                code_hash TEXT NOT NULL UNIQUE,

                used_at INTEGER,

                created_at INTEGER NOT NULL
                    DEFAULT (unixepoch())

            );

            CREATE TABLE IF NOT EXISTS marketplace_login_history (

                id INTEGER PRIMARY KEY AUTOINCREMENT,

                user_id INTEGER
                    REFERENCES marketplace_users(id)
                    ON DELETE SET NULL,

                event TEXT NOT NULL CHECK(
                    event IN (
                        'success',
                        'failed',
                        '2fa_failed',
                        'logout',
                        'password_changed',
                        'session_revoked',
                        'suspicious'
                    )
                ),

                device_name TEXT,

                ip_hash TEXT,

                created_at INTEGER NOT NULL
                    DEFAULT (unixepoch())

            );

            CREATE TABLE IF NOT EXISTS marketplace_admin_accounts (

                user_id INTEGER PRIMARY KEY
                    REFERENCES marketplace_users(id)
                    ON DELETE CASCADE,

                role TEXT NOT NULL CHECK(
                    role IN (
                        'super_admin',
                        'moderator',
                        'finance',
                        'support'
                    )
                ),

                status TEXT NOT NULL DEFAULT 'disabled'
                    CHECK(status IN ('active','disabled')),

                created_at INTEGER NOT NULL
                    DEFAULT (unixepoch())

            );

            CREATE TABLE IF NOT EXISTS marketplace_admin_permissions (

                user_id INTEGER NOT NULL
                    REFERENCES marketplace_admin_accounts(user_id)
                    ON DELETE CASCADE,

                permission TEXT NOT NULL,

                PRIMARY KEY(user_id,permission)

            );

            CREATE INDEX IF NOT EXISTS idx_mp_auth_tokens_user
                ON marketplace_auth_tokens(user_id,purpose);

            CREATE INDEX IF NOT EXISTS idx_mp_auth_tokens_expiry
                ON marketplace_auth_tokens(expires_at);

            CREATE INDEX IF NOT EXISTS idx_mp_recovery_user
                ON marketplace_recovery_codes(user_id);

            CREATE INDEX IF NOT EXISTS idx_mp_login_history_user
                ON marketplace_login_history(user_id,created_at);

        `);

        const columns=new Set(
            db.pragma("table_info(marketplace_sessions)")
                .map(column=>column.name)
        );

        const additions={

            device_name:"TEXT",

            ip_hash:"TEXT",

            last_seen_at:"INTEGER",

            mfa_verified_at:"INTEGER"

        };

        for(const [name,type] of Object.entries(additions)){

            if(!columns.has(name)){

                db.exec(
                    "ALTER TABLE marketplace_sessions "+
                    "ADD COLUMN "+name+" "+type
                );

            }

        }

        db.exec(`
            CREATE INDEX IF NOT EXISTS idx_mp_sessions_expiry
            ON marketplace_sessions(expires_at);
        `);

    }).immediate();

};