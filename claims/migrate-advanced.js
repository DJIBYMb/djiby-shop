
"use strict";

function migrateAdvancedClaims(db){

    db.transaction(()=>{

        db.exec(`
            CREATE TABLE IF NOT EXISTS marketplace_claim_categories (
                claim_id INTEGER PRIMARY KEY
                    REFERENCES marketplace_claims(id),
                category TEXT NOT NULL CHECK(category IN (
                    'not_received',
                    'damaged',
                    'not_conforming',
                    'incomplete',
                    'wrong_product',
                    'other'
                )),
                created_at INTEGER NOT NULL DEFAULT (unixepoch())
            );

            CREATE TABLE IF NOT EXISTS marketplace_claim_evidence (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                claim_id INTEGER NOT NULL
                    REFERENCES marketplace_claims(id),
                user_id INTEGER NOT NULL
                    REFERENCES marketplace_users(id),
                role TEXT NOT NULL CHECK(role IN (
                    'buyer','seller','admin'
                )),
                mime_type TEXT NOT NULL,
                size INTEGER NOT NULL CHECK(size>0),
                sha256 TEXT NOT NULL,
                content BLOB NOT NULL,
                created_at INTEGER NOT NULL DEFAULT (unixepoch())
            );

            CREATE TABLE IF NOT EXISTS marketplace_claim_reopenings (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                claim_id INTEGER NOT NULL UNIQUE
                    REFERENCES marketplace_claims(id),
                user_id INTEGER NOT NULL
                    REFERENCES marketplace_users(id),
                reason TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'pending'
                    CHECK(status IN (
                        'pending','approved','rejected'
                    )),
                admin_id INTEGER REFERENCES marketplace_users(id),
                decision_reason TEXT,
                created_at INTEGER NOT NULL DEFAULT (unixepoch()),
                decided_at INTEGER
            );

            CREATE INDEX IF NOT EXISTS idx_claim_evidence_claim
            ON marketplace_claim_evidence(claim_id,id);

            CREATE INDEX IF NOT EXISTS idx_claim_reopening_status
            ON marketplace_claim_reopenings(status,id);
        `);

    }).immediate();
}

module.exports={migrateAdvancedClaims};
