
"use strict";

function migrateLegal(db) {

    db.transaction(()=>{

        db.exec(`
            CREATE TABLE IF NOT EXISTS marketplace_legal_consents (
                id INTEGER PRIMARY KEY AUTOINCREMENT,

                user_id INTEGER NOT NULL
                    REFERENCES marketplace_users(id),

                document_type TEXT NOT NULL CHECK(
                    document_type IN (
                        'terms','sales','privacy',
                        'delivery','returns',
                        'sellers','prohibited'
                    )
                ),

                document_version TEXT NOT NULL,

                document_hash TEXT NOT NULL,

                acceptance_type TEXT NOT NULL CHECK(
                    acceptance_type IN (
                        'accepted','acknowledged'
                    )
                ),

                created_at INTEGER NOT NULL DEFAULT (unixepoch()),

                UNIQUE(
                    user_id,
                    document_type,
                    document_version,
                    document_hash
                )
            );

            CREATE INDEX IF NOT EXISTS idx_legal_consents_user
            ON marketplace_legal_consents(user_id,id);
        `);

    }).immediate();
}

module.exports = {migrateLegal};
