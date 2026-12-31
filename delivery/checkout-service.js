"use strict";

const crypto=require("node:crypto");

function failure(message,status=409){

    const error=new Error(message);
    error.status=status;
    throw error;

}

module.exports=function createCheckoutService(db,delivery){

    require("../promotions/migrate-promotions")(db);

    db.transaction(()=>{

        db.exec(`
            CREATE TABLE IF NOT EXISTS
                marketplace_delivery_checkout_keys (

                user_id INTEGER NOT NULL
                    REFERENCES marketplace_users(id),

                request_key TEXT NOT NULL,
                request_hash TEXT NOT NULL,
                response_json TEXT NOT NULL,

                created_at INTEGER NOT NULL
                    DEFAULT (unixepoch()),

                PRIMARY KEY(user_id,request_key)
            );
        `);

        const columns=db.pragma(
            "table_info(marketplace_orders)"
        );

        if(!columns.some(c=>c.name==="shipping_fee")){

            db.exec(`
                ALTER TABLE marketplace_orders
                ADD COLUMN shipping_fee INTEGER
                NOT NULL DEFAULT 0
                CHECK(shipping_fee>=0)
            `);

        }

    }).immediate();

    function notify(userId,message){

        db.prepare(`
            INSERT INTO marketplace_notifications
            (user_id,message)
            VALUES (?,?)
        `).run(userId,message);

    }

    function quoteHash(quote){

        const normalized={
            addressId:quote.addressId,
            country:quote.country,

            shipments:quote.shipments.map(s=>({

                shopId:s.shopId,
                currency:s.currency,
                shippingFee:s.shippingFee,
                promotion:s.promotion ?? null,
                pickup:s.pickup,
                minDays:s.minDays,
                maxDays:s.maxDays,

                items:[...s.items].sort(
                    (a,b)=>a.productId-b.productId
                )

            })).sort((a,b)=>
                a.shopId-b.shopId ||
                a.currency.localeCompare(b.currency)
            )

        };

        return crypto.createHash("sha256")
            .update(JSON.stringify(normalized))
            .digest("hex");

    }

    function preview(userId,addressId,pickupShops=[],promotionCode=null){

        const quote=delivery.quotes.quote(
            userId,addressId,pickupShops,promotionCode
        );

        if(quote.error)
            failure(quote.error);

        const address=addressId===null ? null : delivery.addresses.get(userId,addressId);

        const fingerprint=crypto.createHash("sha256")
            .update(quoteHash(quote))
            .update(JSON.stringify(address))
            .digest("hex");

        return {
            ...quote,
            quoteHash:fingerprint
        };

    }

    function checkout(userId,addressId,key,expectedHash,pickupShops=[],promotionCode=null){

        if(addressId!==null && (!Number.isSafeInteger(addressId) || addressId<1)){

            failure("Adresse invalide",400);

        }

        if(typeof key!=="string" ||
           !/^[a-zA-Z0-9-]{16,80}$/.test(key)){

            failure("Cle de commande invalide",400);

        }

        if(typeof expectedHash!=="string" ||
           !/^[a-f0-9]{64}$/.test(expectedHash)){

            failure("Devis de livraison requis",400);

        }

        const requestHash=crypto.createHash("sha256")
            .update(JSON.stringify({
                addressId,
                expectedHash,pickupShops,promotionCode
            }))
            .digest("hex");

        return db.transaction(()=>{

            const previous=db.prepare(`
                SELECT request_hash,response_json
                FROM marketplace_delivery_checkout_keys
                WHERE user_id=? AND request_key=?
            `).get(userId,key);

            if(previous){

                if(previous.request_hash!==requestHash)
                    failure("Cle deja utilisee");

                return JSON.parse(
                    previous.response_json
                );

            }

            const user=db.prepare(`
                SELECT id
                FROM marketplace_users
                WHERE id=? AND status='active'
                AND email_verified=1
            `).get(userId);

            if(!user)
                failure("Compte inaccessible",403);

            const address=addressId===null ? null : delivery.addresses.get(userId,addressId);

            if(addressId!==null && !address)
                failure("Adresse inaccessible",404);

            const quote=preview(userId,addressId,pickupShops,promotionCode);

            if(quote.quoteHash!==expectedHash)
                failure("Panier ou livraison modifie");

            const setting=db.prepare(`
                SELECT value FROM marketplace_settings
                WHERE key='commission_bps'
            `).get();

            const rate=setting?.value;

            if(!Number.isSafeInteger(rate) ||
               rate<0 || rate>3000){

                throw new Error("Commission invalide");

            }

            const snapshot=JSON.stringify(address ? {

                recipient:address.recipient,
                phone:address.phone,
                country:address.country,
                city:address.city,
                postalCode:address.postal_code,
                addressLine:address.address_line,
                additionalInfo:address.additional_info

            } : null);

            const orders=[];

            for(const total of quote.totals){

                const order=db.prepare(`
                    INSERT INTO marketplace_orders
                    (user_id,currency,total,shipping_fee)
                    VALUES (?,?,?,?)
                `).run(
                    userId,
                    total.currency,
                    total.total,
                    total.shippingFee
                );

                const orderId=Number(
                    order.lastInsertRowid
                );

                const shipments=[];

                for(const group of quote.shipments){

                    if(group.currency!==total.currency)
                        continue;

                    const shipment=db.prepare(`
                        INSERT INTO marketplace_shipments
                        (
                            order_id,shop_id,seller_id,
                            address_snapshot,currency,
                            shipping_fee,min_days,max_days
                        )
                        VALUES (?,?,?,?,?,?,?,?)
                    `).run(
                        orderId,
                        group.shopId,
                        group.sellerId,
                        group.pickup ? JSON.stringify({addressLine:group.pickup.address,mode:"pickup"}) : snapshot,
                        group.currency,
                        group.shippingFee,
                        group.minDays,
                        group.maxDays
                    );

                    const shipmentId=Number(
                        shipment.lastInsertRowid
                    );

                    if(group.pickup){
                        const p=db.prepare(`INSERT INTO marketplace_pickup_orders (shipment_id,buyer_id,seller_id,address_snapshot,opening_hours_snapshot,instructions_snapshot) VALUES (?,?,?,?,?,?)`).run(shipmentId,userId,group.sellerId,group.pickup.address,group.pickup.opening_hours,group.pickup.instructions);
                        db.prepare(`INSERT INTO marketplace_pickup_history (pickup_id,status) VALUES (?,'pending')`).run(p.lastInsertRowid);
                    }
                    if(group.promotion){

                        db.prepare(`
                            INSERT INTO marketplace_promotion_uses
                            (promotion_id,user_id,order_id,currency,discount)
                            VALUES (?,?,?,?,?)
                        `).run(
                            group.promotion.id,
                            userId,
                            orderId,
                            group.currency,
                            group.promotion.savings
                        );
                    }

                    for(const item of group.items){

                        const subtotal=
                            item.unitPrice*item.quantity;

                        const commission=Math.round(
                            subtotal*rate/10000
                        );

                        if(!Number.isSafeInteger(subtotal) ||
                           !Number.isSafeInteger(commission) ||
                           commission<0 ||
                           commission>subtotal){

                            throw new Error(
                                "Calcul financier invalide"
                            );

                        }

                        const stock=db.prepare(`
                            UPDATE marketplace_products
                            SET stock=stock-?
                            WHERE id=? AND stock>=?
                            AND status='approved'
                        `).run(
                            item.quantity,
                            item.productId,
                            item.quantity
                        );

                        if(stock.changes!==1)
                            failure("Stock insuffisant");

                        const row=db.prepare(`
                            INSERT INTO marketplace_order_items
                            (
                                order_id,product_id,seller_id,
                                quantity,unit_price,commission
                            )
                            VALUES (?,?,?,?,?,?)
                        `).run(
                            orderId,
                            item.productId,
                            group.sellerId,
                            item.quantity,
                            item.unitPrice,
                            commission
                        );

                        if(item.promotionId){

                            db.prepare(`
                                INSERT INTO marketplace_promotion_items (
                                    order_item_id,promotion_id,
                                    original_unit_price,final_unit_price,
                                    quantity,discount
                                )
                                VALUES (?,?,?,?,?,?)
                            `).run(
                                Number(row.lastInsertRowid),
                                item.promotionId,
                                item.originalUnitPrice,
                                item.unitPrice,
                                item.quantity,
                                item.discount
                            );
                        }

                        db.prepare(`
                            INSERT INTO marketplace_shipment_items
                            (shipment_id,order_item_id)
                            VALUES (?,?)
                        `).run(
                            shipmentId,
                            Number(row.lastInsertRowid)
                        );

                    }

                    db.prepare(`
                        INSERT INTO marketplace_delivery_history
                        (shipment_id,status)
                        VALUES (?,'pending')
                    `).run(shipmentId);

                    const seller=db.prepare(`
                        SELECT user_id
                        FROM marketplace_sellers
                        WHERE id=?
                    `).get(group.sellerId);

                    notify(
                        seller.user_id,
                        "Nouvelle commande simulee "+orderId
                    );

                    shipments.push({

                        id:shipmentId,
                        shopId:group.shopId,
                        shippingFee:group.shippingFee,
                        minDays:group.minDays,
                        maxDays:group.maxDays

                    });

                }

                orders.push({

                    id:orderId,
                    currency:total.currency,
                    subtotal:total.subtotal,
                    shippingFee:total.shippingFee,
                    total:total.total,
                    shipments

                });

            }

            db.prepare(`
                DELETE FROM marketplace_cart
                WHERE user_id=?
            `).run(userId);

            const response={
                orders,
                simulated:true
            };

            db.prepare(`
                INSERT INTO marketplace_delivery_checkout_keys
                (
                    user_id,request_key,
                    request_hash,response_json
                )
                VALUES (?,?,?,?)
            `).run(
                userId,
                key,
                requestHash,
                JSON.stringify(response)
            );

            notify(
                userId,
                "Commande avec livraison enregistree"
            );

            return response;

        }).immediate();

    }

    return {
        preview,
        checkout
    };

};

/* SUNUSHOP_PROMOTIONS_27B */
