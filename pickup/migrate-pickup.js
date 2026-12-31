
"use strict";

module.exports = function migratePickup(db){

    db.transaction(()=>{

        db.exec(`
            CREATE TABLE IF NOT EXISTS marketplace_pickup_settings (
                shop_id INTEGER PRIMARY KEY
                    REFERENCES marketplace_shops(id),

                enabled INTEGER NOT NULL DEFAULT 0
                    CHECK(enabled IN (0,1)),

                address TEXT NOT NULL,
                opening_hours TEXT NOT NULL,
                instructions TEXT NOT NULL DEFAULT '',

                updated_at INTEGER NOT NULL
                    DEFAULT (unixepoch())
            );

            CREATE TABLE IF NOT EXISTS marketplace_pickup_orders (
                id INTEGER PRIMARY KEY AUTOINCREMENT,

                shipment_id INTEGER NOT NULL UNIQUE
                    REFERENCES marketplace_shipments(id),

                buyer_id INTEGER NOT NULL
                    REFERENCES marketplace_users(id),

                seller_id INTEGER NOT NULL
                    REFERENCES marketplace_sellers(id),

                address_snapshot TEXT NOT NULL,
                opening_hours_snapshot TEXT NOT NULL,
                instructions_snapshot TEXT NOT NULL,

                code_hash TEXT,
                code_salt TEXT,

                status TEXT NOT NULL DEFAULT 'pending'
                    CHECK(status IN (
                        'pending',
                        'preparing',
                        'ready',
                        'collected',
                        'confirmed',
                        'cancelled'
                    )),

                attempts INTEGER NOT NULL DEFAULT 0,
                locked_until INTEGER,

                created_at INTEGER NOT NULL
                    DEFAULT (unixepoch()),

                ready_at INTEGER,
                collected_at INTEGER,
                confirmed_at INTEGER
            );

            CREATE TABLE IF NOT EXISTS marketplace_pickup_history (
                id INTEGER PRIMARY KEY AUTOINCREMENT,

                pickup_id INTEGER NOT NULL
                    REFERENCES marketplace_pickup_orders(id),

                status TEXT NOT NULL,

                created_at INTEGER NOT NULL
                    DEFAULT (unixepoch())
            );

            CREATE INDEX IF NOT EXISTS idx_pickup_buyer
                ON marketplace_pickup_orders(buyer_id);

            CREATE INDEX IF NOT EXISTS idx_pickup_seller
                ON marketplace_pickup_orders(seller_id);

            CREATE INDEX IF NOT EXISTS idx_pickup_history
                ON marketplace_pickup_history(pickup_id);
        `);

    }).immediate();
};
