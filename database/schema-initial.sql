

            CREATE TABLE IF NOT EXISTS marketplace_users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                first_name TEXT NOT NULL,
                last_name TEXT NOT NULL,
                email TEXT NOT NULL COLLATE NOCASE UNIQUE,
                phone TEXT,
                password_hash TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'active'
                    CHECK(status IN ('active', 'suspended')),
                email_verified INTEGER NOT NULL DEFAULT 0
                    CHECK(email_verified IN (0, 1)),
                created_at INTEGER NOT NULL DEFAULT (unixepoch()),
                updated_at INTEGER NOT NULL DEFAULT (unixepoch())
            );

            CREATE TABLE IF NOT EXISTS marketplace_sessions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                token_hash TEXT NOT NULL UNIQUE,
                expires_at INTEGER NOT NULL,
                created_at INTEGER NOT NULL DEFAULT (unixepoch()),
                FOREIGN KEY(user_id)
                    REFERENCES marketplace_users(id)
                    ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS marketplace_sellers (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL UNIQUE,
                business_name TEXT NOT NULL,
                country TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'pending'
                    CHECK(status IN (
                        'pending',
                        'approved',
                        'rejected',
                        'suspended'
                    )),
                created_at INTEGER NOT NULL DEFAULT (unixepoch()),
                FOREIGN KEY(user_id)
                    REFERENCES marketplace_users(id)
            );

            CREATE TABLE IF NOT EXISTS marketplace_shops (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                seller_id INTEGER NOT NULL,
                name TEXT NOT NULL,
                slug TEXT NOT NULL UNIQUE,
                description TEXT,
                logo_url TEXT,
                banner_url TEXT,
                status TEXT NOT NULL DEFAULT 'pending'
                    CHECK(status IN (
                        'pending',
                        'active',
                        'suspended'
                    )),
                created_at INTEGER NOT NULL DEFAULT (unixepoch()),
                FOREIGN KEY(seller_id)
                    REFERENCES marketplace_sellers(id)
            );

            CREATE TABLE IF NOT EXISTS marketplace_products (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                shop_id INTEGER NOT NULL,
                name TEXT NOT NULL,
                description TEXT,
                category TEXT,
                price INTEGER NOT NULL CHECK(price > 0),
                currency TEXT NOT NULL DEFAULT 'XOF'
                    CHECK(currency IN ('XOF', 'EUR')),
                stock INTEGER NOT NULL DEFAULT 0
                    CHECK(stock >= 0),
                image_url TEXT,
                status TEXT NOT NULL DEFAULT 'draft'
                    CHECK(status IN (
                        'draft',
                        'pending',
                        'approved',
                        'rejected',
                        'archived'
                    )),
                created_at INTEGER NOT NULL DEFAULT (unixepoch()),
                updated_at INTEGER NOT NULL DEFAULT (unixepoch()),
                FOREIGN KEY(shop_id)
                    REFERENCES marketplace_shops(id)
            );

            CREATE TABLE IF NOT EXISTS marketplace_audit_logs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER,
                action TEXT NOT NULL,
                target_type TEXT,
                target_id INTEGER,
                created_at INTEGER NOT NULL DEFAULT (unixepoch()),
                FOREIGN KEY(user_id)
                    REFERENCES marketplace_users(id)
                    ON DELETE SET NULL
            );

            CREATE INDEX IF NOT EXISTS idx_mp_sessions_user
                ON marketplace_sessions(user_id);

            CREATE INDEX IF NOT EXISTS idx_mp_shops_seller
                ON marketplace_shops(seller_id);

            CREATE INDEX IF NOT EXISTS idx_mp_products_shop
                ON marketplace_products(shop_id);

            CREATE INDEX IF NOT EXISTS idx_mp_products_status
                ON marketplace_products(status);

        