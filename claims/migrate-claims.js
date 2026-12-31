
"use strict";

function migrateClaims(db) {
    db.transaction(() => {
        db.exec(`
            CREATE TABLE IF NOT EXISTS marketplace_claims (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                order_item_id INTEGER NOT NULL
                    REFERENCES marketplace_order_items(id),
                buyer_id INTEGER NOT NULL
                    REFERENCES marketplace_users(id),
                seller_id INTEGER NOT NULL
                    REFERENCES marketplace_sellers(id),
                type TEXT NOT NULL CHECK(
                    type IN ('cancellation','return','refund','dispute')
                ),
                reason TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'pending' CHECK(
                    status IN (
                        'pending','seller_replied','escalated',
                        'approved','rejected','closed'
                    )
                ),
                created_at INTEGER NOT NULL DEFAULT (unixepoch()),
                updated_at INTEGER NOT NULL DEFAULT (unixepoch())
            );

            CREATE UNIQUE INDEX IF NOT EXISTS idx_claim_active
            ON marketplace_claims(order_item_id)
            WHERE status IN (
                'pending','seller_replied','escalated','approved'
            );

            CREATE TABLE IF NOT EXISTS marketplace_claim_messages (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                claim_id INTEGER NOT NULL
                    REFERENCES marketplace_claims(id),
                user_id INTEGER NOT NULL
                    REFERENCES marketplace_users(id),
                role TEXT NOT NULL CHECK(
                    role IN ('buyer','seller','admin')
                ),
                message TEXT NOT NULL,
                created_at INTEGER NOT NULL DEFAULT (unixepoch())
            );

            CREATE TABLE IF NOT EXISTS marketplace_claim_history (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                claim_id INTEGER NOT NULL
                    REFERENCES marketplace_claims(id),
                user_id INTEGER NOT NULL
                    REFERENCES marketplace_users(id),
                action TEXT NOT NULL,
                created_at INTEGER NOT NULL DEFAULT (unixepoch())
            );

            CREATE TABLE IF NOT EXISTS marketplace_refund_requests (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                claim_id INTEGER NOT NULL UNIQUE
                    REFERENCES marketplace_claims(id),
                order_item_id INTEGER NOT NULL UNIQUE
                    REFERENCES marketplace_order_items(id),
                amount INTEGER NOT NULL CHECK(amount > 0),
                currency TEXT NOT NULL CHECK(
                    currency IN ('EUR','XOF')
                ),
                status TEXT NOT NULL DEFAULT 'simulation_pending'
                    CHECK(status IN (
                        'simulation_pending','simulation_cancelled'
                    )),
                created_at INTEGER NOT NULL DEFAULT (unixepoch())
            );

            CREATE INDEX IF NOT EXISTS idx_claim_buyer
            ON marketplace_claims(buyer_id,id);

            CREATE INDEX IF NOT EXISTS idx_claim_seller
            ON marketplace_claims(seller_id,id);

            CREATE INDEX IF NOT EXISTS idx_claim_messages
            ON marketplace_claim_messages(claim_id,id);
        `);
    }).immediate();
}

module.exports = {migrateClaims};
