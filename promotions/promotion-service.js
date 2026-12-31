
"use strict";

function fail(message,status=400){

    const error=new Error(message);
    error.status=status;
    throw error;
}

function integer(value,min,max){

    if(!Number.isSafeInteger(value) ||
       value<min || value>max){

        fail("Valeur numerique invalide");
    }

    return value;
}

function normalizeCode(value){

    if(value===null || value===undefined || value==="")
        return null;

    if(typeof value!=="string")
        fail("Code promotionnel invalide");

    const code=value.trim().toUpperCase();

    if(!/^[A-Z0-9-]{3,32}$/.test(code))
        fail("Code promotionnel invalide");

    return code;
}

module.exports=function createPromotionService(db){

    function create(actorId,sellerId,data){

        if(!data || typeof data!=="object")
            fail("Promotion invalide");

        const title=typeof data.title==="string"
            ? data.title.trim()
            : "";

        if(!title || title.length>120)
            fail("Titre invalide");

        const shopId=integer(data.shopId,1,Number.MAX_SAFE_INTEGER);

        const shop=db.prepare(`
            SELECT s.id,s.seller_id
            FROM marketplace_shops s
            JOIN marketplace_sellers v ON v.id=s.seller_id
            JOIN marketplace_users u ON u.id=v.user_id
            WHERE s.id=?
            AND s.status='active'
            AND v.status='approved'
            AND u.status='active'
        `).get(shopId);

        if(!shop || (sellerId!==null && shop.seller_id!==sellerId))
            fail("Boutique inaccessible",403);

        if(!["EUR","XOF"].includes(data.currency))
            fail("Devise invalide");

        if(!["percentage","fixed","free_shipping"].includes(data.kind))
            fail("Type de promotion invalide");

        const productId=data.productId==null
            ? null
            : integer(data.productId,1,Number.MAX_SAFE_INTEGER);

        if(productId!==null){

            const product=db.prepare(`
                SELECT id FROM marketplace_products
                WHERE id=? AND shop_id=?
                AND currency=? AND status='approved'
            `).get(productId,shopId,data.currency);

            if(!product)
                fail("Produit inaccessible",403);
        }

        if(data.kind==="free_shipping" && productId!==null)
            fail("Livraison gratuite reservee a la boutique");

        const value=data.kind==="percentage"
            ? integer(data.value,1,90)
            : data.kind==="fixed"
                ? integer(data.value,1,100000000)
                : 0;

        const now=Math.floor(Date.now()/1000);

        const startsAt=integer(
            data.startsAt,now-300,now+365*86400
        );

        const endsAt=integer(
            data.endsAt,Math.max(now+1,startsAt+1),
            startsAt+365*86400
        );

        const code=normalizeCode(data.code);

        const minimum=integer(
            data.minimumAmount??0,0,1000000000
        );

        const maxUses=integer(
            data.maxUses??100,1,1000000
        );

        const perUser=integer(
            data.perUser??1,1,maxUses
        );

        return db.transaction(()=>{

            if(code && db.prepare(`
                SELECT id FROM marketplace_promotions
                WHERE code=?
            `).get(code)){

                fail("Code deja utilise",409);
            }

            const result=db.prepare(`
                INSERT INTO marketplace_promotions (
                    seller_id,shop_id,product_id,created_by,
                    title,code,kind,currency,value,
                    minimum_amount,starts_at,ends_at,
                    max_uses,per_user
                )
                VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)
            `).run(
                shop.seller_id,shopId,productId,actorId,
                title,code,data.kind,data.currency,value,
                minimum,startsAt,endsAt,maxUses,perUser
            );

            return {
                id:Number(result.lastInsertRowid),
                code,
                status:"active"
            };

        }).immediate();
    }

    function list(sellerId){

        return db.prepare(`
            SELECT p.*,
                (SELECT COUNT(*)
                 FROM marketplace_promotion_uses u
                 WHERE u.promotion_id=p.id) AS uses,

                (SELECT COALESCE(SUM(discount),0)
                 FROM marketplace_promotion_uses u
                 WHERE u.promotion_id=p.id) AS savings

            FROM marketplace_promotions p

            WHERE (? IS NULL OR p.seller_id=?)

            ORDER BY p.id DESC LIMIT 200
        `).all(sellerId,sellerId);
    }

    function disable(id,sellerId){

        const result=db.prepare(`
            UPDATE marketplace_promotions
            SET status='disabled'
            WHERE id=?
            AND (? IS NULL OR seller_id=?)
        `).run(id,sellerId,sellerId);

        if(result.changes!==1)
            fail("Promotion inaccessible",404);

        return {ok:true};
    }

    function apply(userId,group,code,shippingFee){

        code=normalizeCode(code);

        const promotions=db.prepare(`
            SELECT p.* FROM marketplace_promotions p

            WHERE p.shop_id=?
            AND p.currency=?
            AND p.status='active'
            AND p.starts_at<=unixepoch()
            AND p.ends_at>unixepoch()

            AND (p.code IS NULL OR p.code=?)

            AND p.minimum_amount<=?

            AND (
                SELECT COUNT(*)
                FROM marketplace_promotion_uses u
                WHERE u.promotion_id=p.id
            )<p.max_uses

            AND (
                SELECT COUNT(*)
                FROM marketplace_promotion_uses u
                WHERE u.promotion_id=p.id
                AND u.user_id=?
            )<p.per_user

            ORDER BY p.id ASC

        `).all(
            group.shopId,group.currency,code,
            group.subtotal,userId
        );

        let best=null;

        for(const promo of promotions){

            let discount=0;

            const items=group.items.map(item=>{

                const original=item.unitPrice;

                if(promo.kind==="free_shipping" ||
                   (promo.product_id!==null &&
                    promo.product_id!==item.productId)){

                    return {...item};
                }

                const reduction=promo.kind==="percentage"
                    ? Math.floor(original*promo.value/100)
                    : promo.value;

                const price=Math.max(1,original-reduction);

                const saving=(original-price)*item.quantity;

                discount+=saving;

                if(saving===0)
                    return {...item};

                return {
                    ...item,
                    originalUnitPrice:original,
                    unitPrice:price,
                    promotionId:promo.id,
                    discount:saving
                };
            });

            const shippingDiscount=
                promo.kind==="free_shipping"
                    ? shippingFee
                    : 0;

            const savings=discount+shippingDiscount;

            if(savings<=0) continue;

            if(!best || savings>best.savings){

                best={
                    promotionId:promo.id,
                    title:promo.title,
                    code:promo.code,
                    endsAt:promo.ends_at,
                    items,
                    discount,
                    shippingDiscount,
                    savings
                };
            }
        }

        if(!best){

            return {
                items:group.items,
                subtotal:group.subtotal,
                shippingFee,
                promotion:null
            };
        }

        return {
            items:best.items,
            subtotal:group.subtotal-best.discount,
            shippingFee:shippingFee-best.shippingDiscount,

            promotion:{
                id:best.promotionId,
                title:best.title,
                code:best.code,
                endsAt:best.endsAt,
                discount:best.discount,
                shippingDiscount:best.shippingDiscount,
                savings:best.savings
            }
        };
    }

    return {
        create,list,disable,apply
    };
};

/* SUNUSHOP_PROMOTIONS_27B */
