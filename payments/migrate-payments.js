
"use strict";

function migratePayments(db) {

    db.transaction(() => {

        db.exec(`
            CREATE TABLE IF NOT EXISTS marketplace_stripe_accounts (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                seller_id INTEGER NOT NULL UNIQUE
                    REFERENCES marketplace_sellers(id),
                stripe_account_id TEXT UNIQUE,
                country TEXT NOT NULL,
                charges_enabled INTEGER NOT NULL DEFAULT 0,
                payouts_enabled INTEGER NOT NULL DEFAULT 0,
                details_submitted INTEGER NOT NULL DEFAULT 0,
                status TEXT NOT NULL DEFAULT 'not_connected'
                    CHECK(status IN (
                        'not_connected','pending',
                        'restricted','active','disabled'
                    )),
                created_at INTEGER NOT NULL DEFAULT (unixepoch()),
                updated_at INTEGER NOT NULL DEFAULT (unixepoch())
            );

            CREATE TABLE IF NOT EXISTS marketplace_payment_transactions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                order_id INTEGER NOT NULL UNIQUE
                    REFERENCES marketplace_orders(id),
                provider TEXT NOT NULL DEFAULT 'stripe'
                    CHECK(provider='stripe'),
                provider_payment_id TEXT UNIQUE,
                currency TEXT NOT NULL
                    CHECK(currency IN ('EUR','XOF')),
                amount INTEGER NOT NULL CHECK(amount>0),
                status TEXT NOT NULL DEFAULT 'simulation_pending'
                    CHECK(status IN (
                        'simulation_pending',
                        'simulation_recorded',
                        'simulation_cancelled'
                    )),
                idempotency_key TEXT NOT NULL UNIQUE,
                created_at INTEGER NOT NULL DEFAULT (unixepoch())
            );

            CREATE TABLE IF NOT EXISTS marketplace_payment_allocations (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                transaction_id INTEGER NOT NULL
                    REFERENCES marketplace_payment_transactions(id),
                order_item_id INTEGER NOT NULL UNIQUE
                    REFERENCES marketplace_order_items(id),
                seller_id INTEGER NOT NULL
                    REFERENCES marketplace_sellers(id),
                gross INTEGER NOT NULL CHECK(gross>0),
                commission INTEGER NOT NULL CHECK(commission>=0),
                seller_net INTEGER NOT NULL CHECK(seller_net>=0),
                CHECK(gross=commission+seller_net)
            );

            CREATE TABLE IF NOT EXISTS marketplace_payment_events (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                provider TEXT NOT NULL DEFAULT 'stripe'
                    CHECK(provider='stripe'),
                event_id TEXT NOT NULL UNIQUE,
                event_type TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'pending'
                    CHECK(status IN (
                        'pending','processed','failed'
                    )),
                created_at INTEGER NOT NULL DEFAULT (unixepoch()),
                processed_at INTEGER
            );

            CREATE TABLE IF NOT EXISTS marketplace_financial_ledger (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                seller_id INTEGER NOT NULL
                    REFERENCES marketplace_sellers(id),
                currency TEXT NOT NULL
                    CHECK(currency IN ('EUR','XOF')),
                entry_type TEXT NOT NULL CHECK(entry_type IN (
                    'sale_pending',
                    'sale_release',
                    'refund_reserve',
                    'refund_release',
                    'payout_reserve',
                    'payout_release'
                )),
                amount INTEGER NOT NULL CHECK(amount>0),
                reference_type TEXT NOT NULL,
                reference_id INTEGER NOT NULL,
                simulated INTEGER NOT NULL DEFAULT 1
                    CHECK(simulated=1),
                created_at INTEGER NOT NULL DEFAULT (unixepoch()),
                UNIQUE(entry_type,reference_type,reference_id)
            );

            CREATE INDEX IF NOT EXISTS idx_mp_payment_seller
            ON marketplace_payment_allocations(seller_id);

            CREATE INDEX IF NOT EXISTS idx_mp_ledger_seller
            ON marketplace_financial_ledger(seller_id,currency,id);

            CREATE INDEX IF NOT EXISTS idx_mp_payment_events
            ON marketplace_payment_events(status,id);
        `);

    }).immediate();
}

module.exports = {migratePayments};
