module.exports = function migrateV2(db) {

    db.transaction(() => {

        db.exec(`
            CREATE TABLE IF NOT EXISTS marketplace_settings (
                key TEXT PRIMARY KEY,
                value INTEGER NOT NULL
            );

            INSERT OR IGNORE INTO marketplace_settings
            VALUES ('commission_bps',1000);

            CREATE TABLE IF NOT EXISTS marketplace_product_images (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                product_id INTEGER NOT NULL
                    REFERENCES marketplace_products(id),
                filename TEXT NOT NULL UNIQUE,
                created_at INTEGER NOT NULL DEFAULT (unixepoch())
            );

            CREATE TABLE IF NOT EXISTS marketplace_cart (
                user_id INTEGER NOT NULL
                    REFERENCES marketplace_users(id),
                product_id INTEGER NOT NULL
                    REFERENCES marketplace_products(id),
                quantity INTEGER NOT NULL CHECK(quantity BETWEEN 1 AND 100),
                PRIMARY KEY(user_id,product_id)
            );

            CREATE TABLE IF NOT EXISTS marketplace_checkout_keys (
                user_id INTEGER NOT NULL
                    REFERENCES marketplace_users(id),
                request_key TEXT NOT NULL,
                response_json TEXT NOT NULL,
                PRIMARY KEY(user_id,request_key)
            );

            CREATE TABLE IF NOT EXISTS marketplace_notifications (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL
                    REFERENCES marketplace_users(id),
                message TEXT NOT NULL,
                is_read INTEGER NOT NULL DEFAULT 0,
                created_at INTEGER NOT NULL DEFAULT (unixepoch())
            );

            CREATE TABLE IF NOT EXISTS marketplace_withdrawals (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                seller_id INTEGER NOT NULL
                    REFERENCES marketplace_sellers(id),
                amount INTEGER NOT NULL CHECK(amount>0),
                currency TEXT NOT NULL CHECK(currency IN ('EUR','XOF')),
                status TEXT NOT NULL DEFAULT 'pending'
                    CHECK(status IN ('pending','approved','rejected')),
                created_at INTEGER NOT NULL DEFAULT (unixepoch())
            );

            CREATE INDEX IF NOT EXISTS idx_mp_v2_images
                ON marketplace_product_images(product_id);

            CREATE INDEX IF NOT EXISTS idx_mp_v2_notifications
                ON marketplace_notifications(user_id,is_read);

            CREATE INDEX IF NOT EXISTS idx_mp_v2_withdrawals
                ON marketplace_withdrawals(seller_id,currency,status);
        `);

        const columns = db.pragma(
            "table_info(marketplace_order_items)"
        );

        if (!columns.some(c => c.name === "tracking_number")) {
            db.exec(`
                ALTER TABLE marketplace_order_items
                ADD COLUMN tracking_number TEXT
            `);
        }

    })();

};