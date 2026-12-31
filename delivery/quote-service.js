"use strict";

module.exports=function createQuoteService(db){

    const promotions=require("../promotions/promotion-service")(db);

    function quote(userId,addressId,pickupShops=[],promotionCode=null){
        if(!Array.isArray(pickupShops) || pickupShops.length>200 || pickupShops.some(x=>!Number.isSafeInteger(x)||x<1)) return {error:"Choix invalide"};
        const selected=new Set(pickupShops);

        const address=db.prepare(`
            SELECT * FROM marketplace_addresses
            WHERE id=? AND user_id=?
        `).get(addressId,userId);

        if(addressId!==null && !address){

            return {error:"Adresse inaccessible"};

        }

        const rows=db.prepare(`
            SELECT c.quantity,p.id AS product_id,
                   p.name,p.price,p.currency,p.stock,
                   p.status AS product_status,
                   s.id AS shop_id,s.name AS shop_name,
                   s.status AS shop_status,
                   v.id AS seller_id,
                   v.status AS seller_status,
                   u.status AS user_status
            FROM marketplace_cart c
            JOIN marketplace_products p ON p.id=c.product_id
            JOIN marketplace_shops s ON s.id=p.shop_id
            JOIN marketplace_sellers v ON v.id=s.seller_id
            JOIN marketplace_users u ON u.id=v.user_id
            WHERE c.user_id=?
        `).all(userId);

        if(!rows.length)
            return {error:"Panier vide"};

        const groups=new Map();

        for(const row of rows){

            if(row.product_status!=="approved" ||
               row.shop_status!=="active" ||
               row.seller_status!=="approved" ||
               row.user_status!=="active" ||
               row.stock<row.quantity){

                return {error:"Produit indisponible"};

            }

            const key=row.shop_id+":"+row.currency;

            if(!groups.has(key)){

                groups.set(key,{
                    shopId:row.shop_id,
                    shopName:row.shop_name,
                    sellerId:row.seller_id,
                    currency:row.currency,
                    subtotal:0,
                    items:[]
                });

            }

            const group=groups.get(key);
            const subtotal=row.price*row.quantity;

            if(!Number.isSafeInteger(subtotal) || subtotal<1)
                throw new Error("Calcul invalide");

            group.subtotal+=subtotal;

            if(!Number.isSafeInteger(group.subtotal))
                throw new Error("Total invalide");

            group.items.push({
                productId:row.product_id,
                quantity:row.quantity,
                unitPrice:row.price
            });

        }

        const totals=new Map();
        const shipments=[];

        for(const group of groups.values()){

            const pickup=selected.has(group.shopId) ? db.prepare(`SELECT address,opening_hours,instructions FROM marketplace_pickup_settings WHERE shop_id=? AND enabled=1`).get(group.shopId) : null;
            if(selected.has(group.shopId) && !pickup) return {error:"Retrait indisponible"};
            if(!pickup && !address) return {error:"Adresse de livraison requise"};
            const rate=pickup ? {fee:0,free_threshold:null,min_days:1,max_days:7} : db.prepare(`
                SELECT *
                FROM marketplace_delivery_rates
                WHERE shop_id=? AND country=?
                AND currency=? AND enabled=1
            `).get(
                group.shopId,
                address.country,
                group.currency
            );

            if(!rate){

                return {
                    error:"Livraison indisponible",
                    shopId:group.shopId
                };

            }

            let shippingFee=
                rate.free_threshold!==null &&
                group.subtotal>=rate.free_threshold
                    ? 0
                    : rate.fee;

            const originalSubtotal=group.subtotal;

            const offer=promotions.apply(
                userId,group,promotionCode,shippingFee
            );

            group.items=offer.items;
            group.subtotal=offer.subtotal;
            group.originalSubtotal=originalSubtotal;
            group.promotion=offer.promotion;

            shippingFee=offer.shippingFee;

            const total=group.subtotal+shippingFee;

            if(!Number.isSafeInteger(total))
                throw new Error("Total livraison invalide");

            shipments.push({
                ...group,
                pickup:pickup || null,
                shippingFee,
                total,
                minDays:rate.min_days,
                maxDays:rate.max_days
            });

            if(!totals.has(group.currency)){

                totals.set(group.currency,{
                    currency:group.currency,
                    subtotal:0,
                    shippingFee:0,
                    total:0
                });

            }

            const currency=totals.get(group.currency);

            currency.subtotal+=group.subtotal;
            currency.shippingFee+=shippingFee;
            currency.total+=total;

            if(!Number.isSafeInteger(currency.total))
                throw new Error("Total devise invalide");

        }

        if(promotionCode &&
           !shipments.some(s=>
               s.promotion?.code===String(promotionCode).trim().toUpperCase()
           )){

            return {error:"Code promotionnel indisponible ou non applicable"};
        }

        return {
            addressId:address?.id ?? null,
            country:address?.country ?? null,
            pickupShops:[...selected].sort((a,b)=>a-b),
            shipments,
            totals:[...totals.values()],
            simulated:true
        };

    }

    return {quote};

};

/* SUNUSHOP_PROMOTIONS_27B */
