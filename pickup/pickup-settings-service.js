
"use strict";

const {
    validateSettings
} = require("./pickup-validation");

module.exports = function createSettingsService(db){

    function ownedShop(sellerId,shopId){

        return db.prepare(`
            SELECT s.id
            FROM marketplace_shops s
            JOIN marketplace_sellers v
                ON v.id=s.seller_id
            JOIN marketplace_users u
                ON u.id=v.user_id
            WHERE s.id=?
                AND s.seller_id=?
                AND s.status='active'
                AND v.status='approved'
                AND u.status='active'
        `).get(shopId,sellerId);
    }

    function get(sellerId,shopId){

        if(!ownedShop(sellerId,shopId)){
            return null;
        }

        return db.prepare(`
            SELECT *
            FROM marketplace_pickup_settings
            WHERE shop_id=?
        `).get(shopId) || {
            shop_id:shopId,
            enabled:0,
            address:"",
            opening_hours:"",
            instructions:""
        };
    }

    function save(sellerId,shopId,data){

        const settings = validateSettings(data);

        return db.transaction(()=>{

            if(!ownedShop(sellerId,shopId)){
                return null;
            }

            db.prepare(`
                INSERT INTO marketplace_pickup_settings
                (
                    shop_id,
                    enabled,
                    address,
                    opening_hours,
                    instructions
                )
                VALUES (?,?,?,?,?)

                ON CONFLICT(shop_id)
                DO UPDATE SET
                    enabled=excluded.enabled,
                    address=excluded.address,
                    opening_hours=excluded.opening_hours,
                    instructions=excluded.instructions,
                    updated_at=unixepoch()
            `).run(
                shopId,
                settings.enabled ? 1 : 0,
                settings.address,
                settings.openingHours,
                settings.instructions
            );

            return get(sellerId,shopId);

        }).immediate();
    }

    function publicSettings(shopId){

        return db.prepare(`
            SELECT
                p.shop_id,
                p.address,
                p.opening_hours,
                p.instructions

            FROM marketplace_pickup_settings p

            JOIN marketplace_shops s
                ON s.id=p.shop_id

            JOIN marketplace_sellers v
                ON v.id=s.seller_id

            JOIN marketplace_users u
                ON u.id=v.user_id

            WHERE p.shop_id=?
                AND p.enabled=1
                AND s.status='active'
                AND v.status='approved'
                AND u.status='active'
        `).get(shopId) || null;
    }

    return {get,save,publicSettings};
};
