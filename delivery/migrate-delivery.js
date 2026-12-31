"use strict";

module.exports=function migrateDelivery(db){

    db.transaction(()=>{

        db.exec(`
            CREATE TABLE IF NOT EXISTS marketplace_addresses (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL
                    REFERENCES marketplace_users(id),
                recipient TEXT NOT NULL,
                phone TEXT NOT NULL,
                country TEXT NOT NULL
                    CHECK(country IN ('FR','SN')),
                city TEXT NOT NULL,
                postal_code TEXT,
                address_line TEXT NOT NULL,
                additional_info TEXT,
                is_default INTEGER NOT NULL DEFAULT 0
                    CHECK(is_default IN (0,1)),
                created_at INTEGER NOT NULL DEFAULT (unixepoch())
            );

            CREATE UNIQUE INDEX IF NOT EXISTS
                idx_mp_default_address
            ON marketplace_addresses(user_id)
            WHERE is_default=1;

            CREATE TABLE IF NOT EXISTS marketplace_delivery_rates (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                shop_id INTEGER NOT NULL
                    REFERENCES marketplace_shops(id),
                country TEXT NOT NULL
                    CHECK(country IN ('FR','SN')),
                currency TEXT NOT NULL
                    CHECK(currency IN ('EUR','XOF')),
                fee INTEGER NOT NULL CHECK(fee>=0),
                free_threshold INTEGER
                    CHECK(free_threshold IS NULL OR free_threshold>0),
                min_days INTEGER NOT NULL CHECK(min_days>=1),
                max_days INTEGER NOT NULL CHECK(max_days>=min_days),
                enabled INTEGER NOT NULL DEFAULT 1
                    CHECK(enabled IN (0,1)),
                UNIQUE(shop_id,country,currency)
            );

            CREATE TABLE IF NOT EXISTS marketplace_shipments (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                order_id INTEGER NOT NULL
                    REFERENCES marketplace_orders(id),
                shop_id INTEGER NOT NULL
                    REFERENCES marketplace_shops(id),
                seller_id INTEGER NOT NULL
                    REFERENCES marketplace_sellers(id),
                address_snapshot TEXT NOT NULL,
                currency TEXT NOT NULL
                    CHECK(currency IN ('EUR','XOF')),
                shipping_fee INTEGER NOT NULL CHECK(shipping_fee>=0),
                min_days INTEGER NOT NULL,
                max_days INTEGER NOT NULL,
                carrier TEXT,
                tracking_number TEXT,
                status TEXT NOT NULL DEFAULT 'pending'
                    CHECK(status IN (
                        'pending','preparing','shipped',
                        'delivered','cancelled'
                    )),
                created_at INTEGER NOT NULL DEFAULT (unixepoch()),
                UNIQUE(order_id,shop_id)
            );

            CREATE TABLE IF NOT EXISTS marketplace_shipment_items (
                shipment_id INTEGER NOT NULL
                    REFERENCES marketplace_shipments(id),
                order_item_id INTEGER NOT NULL UNIQUE
                    REFERENCES marketplace_order_items(id),
                PRIMARY KEY(shipment_id,order_item_id)
            );

            CREATE TABLE IF NOT EXISTS marketplace_delivery_history (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                shipment_id INTEGER NOT NULL
                    REFERENCES marketplace_shipments(id),
                status TEXT NOT NULL,
                created_at INTEGER NOT NULL DEFAULT (unixepoch())
            );

            CREATE INDEX IF NOT EXISTS idx_mp_addresses_user
                ON marketplace_addresses(user_id);

            CREATE INDEX IF NOT EXISTS idx_mp_shipments_seller
                ON marketplace_shipments(seller_id);

            CREATE INDEX IF NOT EXISTS idx_mp_delivery_history
                ON marketplace_delivery_history(shipment_id);
        `);

    }).immediate();

};