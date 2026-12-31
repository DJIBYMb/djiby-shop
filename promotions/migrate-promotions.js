
"use strict";

module.exports=function migratePromotions(db){

    db.transaction(()=>{

        db.exec(`
            CREATE TABLE IF NOT EXISTS marketplace_promotions (

                id INTEGER PRIMARY KEY AUTOINCREMENT,

                seller_id INTEGER NOT NULL
                    REFERENCES marketplace_sellers(id),

                shop_id INTEGER NOT NULL
                    REFERENCES marketplace_shops(id),

                product_id INTEGER
                    REFERENCES marketplace_products(id),

                created_by INTEGER NOT NULL
                    REFERENCES marketplace_users(id),

                title TEXT NOT NULL,

                code TEXT COLLATE NOCASE UNIQUE,

                kind TEXT NOT NULL CHECK(
                    kind IN ('percentage','fixed','free_shipping')
                ),

                currency TEXT NOT NULL CHECK(
                    currency IN ('EUR','XOF')
                ),

                value INTEGER NOT NULL CHECK(value>=0),

                minimum_amount INTEGER NOT NULL DEFAULT 0
                    CHECK(minimum_amount>=0),

                starts_at INTEGER NOT NULL,

                ends_at INTEGER NOT NULL
                    CHECK(ends_at>starts_at),

                max_uses INTEGER NOT NULL
                    CHECK(max_uses>=1),

                per_user INTEGER NOT NULL DEFAULT 1
                    CHECK(per_user>=1),

                status TEXT NOT NULL DEFAULT 'active'
                    CHECK(status IN ('active','disabled')),

                created_at INTEGER NOT NULL DEFAULT (unixepoch())

            );

            CREATE TABLE IF NOT EXISTS marketplace_promotion_uses (

                id INTEGER PRIMARY KEY AUTOINCREMENT,

                promotion_id INTEGER NOT NULL
                    REFERENCES marketplace_promotions(id),

                user_id INTEGER NOT NULL
                    REFERENCES marketplace_users(id),

                order_id INTEGER NOT NULL
                    REFERENCES marketplace_orders(id),

                currency TEXT NOT NULL,

                discount INTEGER NOT NULL CHECK(discount>0),

                created_at INTEGER NOT NULL DEFAULT (unixepoch()),

                UNIQUE(promotion_id,order_id)

            );

            CREATE TABLE IF NOT EXISTS marketplace_promotion_items (

                order_item_id INTEGER PRIMARY KEY
                    REFERENCES marketplace_order_items(id),

                promotion_id INTEGER NOT NULL
                    REFERENCES marketplace_promotions(id),

                original_unit_price INTEGER NOT NULL,

                final_unit_price INTEGER NOT NULL,

                quantity INTEGER NOT NULL,

                discount INTEGER NOT NULL CHECK(discount>0)

            );

            CREATE INDEX IF NOT EXISTS idx_mp_promotions_shop
                ON marketplace_promotions(shop_id,status);

            CREATE INDEX IF NOT EXISTS idx_mp_promotion_uses_user
                ON marketplace_promotion_uses(promotion_id,user_id);
        `);

    }).immediate();
};

/* SUNUSHOP_PROMOTIONS_27B */
