
"use strict";

module.exports=function createCatalogService(db){

    function offers(products){

        if(!Array.isArray(products) || !products.length)
            return [];

        const now=Math.floor(Date.now()/1000);

        const shopIds=[
            ...new Set(products.map(p=>p.shop_id))
        ];

        const placeholders=shopIds.map(()=>"?").join(",");

        const promotions=db.prepare(
            "SELECT p.id,p.shop_id,p.product_id,"+
            "p.title,p.kind,p.currency,p.value,"+
            "p.minimum_amount,p.ends_at,p.per_user,"+
            "CASE WHEN p.code IS NULL THEN 0 ELSE 1 END "+
            "AS requires_code "+
            "FROM marketplace_promotions p "+
            "JOIN marketplace_shops s ON s.id=p.shop_id "+
            "JOIN marketplace_sellers v ON v.id=s.seller_id "+
            "JOIN marketplace_users u ON u.id=v.user_id "+
            "WHERE p.shop_id IN ("+placeholders+") "+
            "AND p.seller_id=s.seller_id "+
            "AND p.status='active' "+
            "AND s.status='active' "+
            "AND v.status='approved' "+
            "AND u.status='active' "+
            "AND p.starts_at<=? AND p.ends_at>? "+
            "AND (SELECT COUNT(*) "+
            "FROM marketplace_promotion_uses x "+
            "WHERE x.promotion_id=p.id)<p.max_uses "+
            "ORDER BY p.id ASC"
        ).all(...shopIds,now,now);

        const groups=new Map();

        for(const promotion of promotions){

            if(!groups.has(promotion.shop_id))
                groups.set(promotion.shop_id,[]);

            groups.get(promotion.shop_id).push(promotion);
        }

        return products.map(product=>{

            let best=null;

            const conditions=[];

            if(product.stock>0){

                for(const promo of groups.get(product.shop_id)||[]){

                    if(promo.currency!==product.currency)
                        continue;

                    if(promo.product_id!==null &&
                       promo.product_id!==product.id)
                        continue;

                    const conditional=
                        Boolean(promo.requires_code) ||
                        promo.minimum_amount>0 ||
                        promo.kind==="free_shipping";

                    if(conditional){

                        conditions.push({
                            id:promo.id,
                            title:promo.title,
                            kind:promo.kind,
                            value:promo.value,
                            requiresCode:Boolean(promo.requires_code),
                            minimumAmount:promo.minimum_amount,
                            endsAt:promo.ends_at
                        });

                        continue;
                    }

                    const reduction=
                        promo.kind==="percentage"
                            ? Math.floor(
                                product.price*promo.value/100
                            )
                            : promo.value;

                    const finalPrice=Math.max(
                        1,product.price-reduction
                    );

                    const saving=product.price-finalPrice;

                    if(saving<=0)
                        continue;

                    if(!best || saving>best.saving){

                        best={
                            id:promo.id,
                            title:promo.title,
                            kind:promo.kind,
                            value:promo.value,
                            originalPrice:product.price,
                            finalPrice,
                            saving,
                            endsAt:promo.ends_at,
                            eligibilityRequired:true
                        };
                    }
                }
            }

            return {
                ...product,
                promotion:best,
                conditionalOffers:conditions.slice(0,5)
            };
        });
    }

    return {offers};
};

/* SUNUSHOP_PROMOTIONS_27F2 */
