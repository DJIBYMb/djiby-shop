"use strict";

const {
    validateRate
}=require("./delivery-validation");

module.exports=function createRateService(db){

    function ownedShop(sellerId,shopId){

        return db.prepare(`
            SELECT s.id
            FROM marketplace_shops s
            JOIN marketplace_sellers v ON v.id=s.seller_id
            JOIN marketplace_users u ON u.id=v.user_id
            WHERE s.id=? AND s.seller_id=?
            AND s.status='active'
            AND v.status='approved'
            AND u.status='active'
        `).get(shopId,sellerId);

    }

    function list(sellerId,shopId){

        if(!ownedShop(sellerId,shopId))
            return null;

        return db.prepare(`
            SELECT * FROM marketplace_delivery_rates
            WHERE shop_id=?
            ORDER BY country,currency
        `).all(shopId);

    }

    function save(sellerId,shopId,data){

        const rate=validateRate(data);

        return db.transaction(()=>{

            if(!ownedShop(sellerId,shopId))
                return null;

            db.prepare(`
                INSERT INTO marketplace_delivery_rates
                (
                    shop_id,country,currency,fee,
                    free_threshold,min_days,max_days,enabled
                )
                VALUES (?,?,?,?,?,?,?,?)
                ON CONFLICT(shop_id,country,currency)
                DO UPDATE SET
                    fee=excluded.fee,
                    free_threshold=excluded.free_threshold,
                    min_days=excluded.min_days,
                    max_days=excluded.max_days,
                    enabled=excluded.enabled
            `).run(
                shopId,
                rate.country,
                rate.currency,
                rate.fee,
                rate.freeThreshold,
                rate.minDays,
                rate.maxDays,
                rate.enabled?1:0
            );

            return list(sellerId,shopId);

        }).immediate();

    }

    return {list,save};

};