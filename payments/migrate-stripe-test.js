"use strict";

function migrateStripeTest(db) {

    db.transaction(() => {

        db.exec(`
            CREATE TABLE IF NOT EXISTS sunushop_stripe_test_sessions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,

                order_id INTEGER NOT NULL UNIQUE
                    REFERENCES marketplace_orders(id),

                session_id TEXT NOT NULL UNIQUE
                    CHECK(substr(session_id,1,8)='cs_test_'),

                payment_id TEXT UNIQUE,

                currency TEXT NOT NULL
                    CHECK(currency IN ('EUR','XOF')),

                amount INTEGER NOT NULL
                    CHECK(typeof(amount)='integer' AND amount>0),

                status TEXT NOT NULL DEFAULT 'pending'
                    CHECK(status IN (
                        'pending',
                        'paid',
                        'expired',
                        'failed'
                    )),

                environment TEXT NOT NULL DEFAULT 'test'
                    CHECK(environment='test'),

                created_at INTEGER NOT NULL DEFAULT (unixepoch()),

                paid_at INTEGER,

                CHECK(
                    status<>'paid' OR
                    (payment_id IS NOT NULL AND paid_at IS NOT NULL)
                )
            );

            CREATE TABLE IF NOT EXISTS sunushop_stripe_test_events (
                event_id TEXT PRIMARY KEY,

                event_type TEXT NOT NULL,

                status TEXT NOT NULL DEFAULT 'pending'
                    CHECK(status IN (
                        'pending',
                        'processed',
                        'failed'
                    )),

                environment TEXT NOT NULL DEFAULT 'test'
                    CHECK(environment='test'),

                created_at INTEGER NOT NULL DEFAULT (unixepoch()),

                processed_at INTEGER
            );

            CREATE TABLE IF NOT EXISTS sunushop_stripe_test_allocations (
                id INTEGER PRIMARY KEY AUTOINCREMENT,

                session_id INTEGER NOT NULL
                    REFERENCES sunushop_stripe_test_sessions(id),

                order_item_id INTEGER NOT NULL UNIQUE
                    REFERENCES marketplace_order_items(id),

                seller_id INTEGER NOT NULL
                    REFERENCES marketplace_sellers(id),

                currency TEXT NOT NULL
                    CHECK(currency IN ('EUR','XOF')),

                gross INTEGER NOT NULL
                    CHECK(typeof(gross)='integer' AND gross>0),

                commission INTEGER NOT NULL
                    CHECK(typeof(commission)='integer' AND commission>=0),

                seller_net INTEGER NOT NULL
                    CHECK(typeof(seller_net)='integer' AND seller_net>=0),

                CHECK(gross=commission+seller_net)
            );

            CREATE INDEX IF NOT EXISTS idx_sunu_stripe_test_seller
            ON sunushop_stripe_test_allocations(seller_id,currency);

            CREATE INDEX IF NOT EXISTS idx_sunu_stripe_test_status
            ON sunushop_stripe_test_sessions(status);

            CREATE INDEX IF NOT EXISTS idx_sunu_stripe_test_events
            ON sunushop_stripe_test_events(status);
        `);

    }).immediate();
}

module.exports = { migrateStripeTest };