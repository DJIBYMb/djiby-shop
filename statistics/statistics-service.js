
"use strict";

const {
    createFinancialHold
}=require("../finance/financial-hold");

module.exports=function createStatistics(db){

    const finance=createFinancialHold(db);

    function fail(status,message){

        const error=new Error(message);

        error.status=status;

        throw error;
    }

    function options(input={}){

        const days=Number(input.days||30);

        if(![7,30,90,365].includes(days))
            fail(400,"Periode invalide");

        const currency=input.currency||"XOF";

        if(!["EUR","XOF"].includes(currency))
            fail(400,"Devise invalide");

        let shopId=null;

        if(input.shopId!==undefined &&
           input.shopId!==null &&
           input.shopId!==""){

            shopId=Number(input.shopId);

            if(!Number.isSafeInteger(shopId) ||
               shopId<=0)
                fail(400,"Boutique invalide");
        }

        return {days,currency,shopId};
    }

    function sellerAccess(sellerId,shopId){

        const seller=db.prepare(
            "SELECT id FROM marketplace_sellers "+
            "WHERE id=? AND status='approved'"
        ).get(sellerId);

        if(!seller)
            fail(403,"Vendeur indisponible");

        if(shopId){

            const shop=db.prepare(
                "SELECT id FROM marketplace_shops "+
                "WHERE id=? AND seller_id=?"
            ).get(shopId,sellerId);

            if(!shop)
                fail(404,"Boutique inaccessible");
        }
    }

    const dateExpression=
        "CASE WHEN typeof(o.created_at) "+
        "IN ('integer','real') "+
        "THEN CAST(o.created_at AS INTEGER) "+
        "ELSE unixepoch(o.created_at) END";

    function scope(){

        return [
            "FROM marketplace_order_items i",
            "JOIN marketplace_orders o ON o.id=i.order_id",
            "JOIN marketplace_products p ON p.id=i.product_id",
            "JOIN marketplace_shops sh ON sh.id=p.shop_id",
            "WHERE i.seller_id=@sellerId",
            "AND sh.seller_id=@sellerId",
            "AND o.currency=@currency",
            "AND (@shopId IS NULL OR sh.id=@shopId)",
            "AND "+dateExpression+">=@start",
            "AND "+dateExpression+"<@end"
        ].join(" ");
    }

    function aggregate(params){

        return db.prepare(
            "SELECT "+
            "COUNT(DISTINCT o.id) AS orders,"+
            "COUNT(DISTINCT CASE WHEN "+
            "i.fulfillment!='cancelled' "+
            "THEN o.user_id END) AS customers,"+
            "COALESCE(SUM(CASE WHEN "+
            "i.fulfillment!='cancelled' "+
            "THEN i.quantity ELSE 0 END),0) AS units,"+
            "COALESCE(SUM(CASE WHEN "+
            "i.fulfillment!='cancelled' "+
            "THEN i.quantity*i.unit_price "+
            "ELSE 0 END),0) AS gross,"+
            "COALESCE(SUM(CASE WHEN "+
            "i.fulfillment='delivered' "+
            "THEN i.quantity*i.unit_price "+
            "ELSE 0 END),0) AS deliveredGross,"+
            "COALESCE(SUM(CASE WHEN "+
            "i.fulfillment!='cancelled' "+
            "THEN i.commission ELSE 0 END),0) "+
            "AS commissions,"+
            "COUNT(*) AS orderLines,"+
            "COALESCE(SUM(CASE WHEN "+
            "i.fulfillment='cancelled' "+
            "THEN 1 ELSE 0 END),0) "+
            "AS cancelledLines "+
            scope()
        ).get(params);
    }

    function variation(current,previous){

        if(previous===0)
            return current===0?0:null;

        return Math.round(
            (current-previous)/previous*10000
        )/100;
    }

    function dashboard(sellerId,input={}){

        const config=options(input);

        sellerAccess(
            sellerId,
            config.shopId
        );

        const now=Math.floor(Date.now()/1000);

        const today=Math.floor(now/86400)*86400;

        const end=today+86400;

        const start=end-config.days*86400;

        const params={

            sellerId,

            currency:config.currency,

            shopId:config.shopId,

            start,end
        };

        const current=aggregate(params);

        const previous=aggregate({

            ...params,

            start:start-config.days*86400,

            end:start
        });

        const dailyRows=db.prepare(
            "SELECT strftime('%Y-%m-%d',"+
            dateExpression+",'unixepoch') AS day,"+
            "COALESCE(SUM(CASE WHEN "+
            "i.fulfillment!='cancelled' "+
            "THEN i.quantity*i.unit_price "+
            "ELSE 0 END),0) AS gross,"+
            "COUNT(DISTINCT o.id) AS orders "+
            scope()+
            " GROUP BY day ORDER BY day"
        ).all(params);

        const dailyMap=new Map(
            dailyRows.map(row=>[row.day,row])
        );

        const daily=[];

        for(let time=start;time<end;time+=86400){

            const day=new Date(time*1000)
                .toISOString().slice(0,10);

            daily.push(
                dailyMap.get(day)||
                {day,gross:0,orders:0}
            );
        }

        const products=db.prepare(
            "SELECT p.id,p.name,p.stock,"+
            "COALESCE(SUM(CASE WHEN "+
            "o.id IS NOT NULL AND "+
            "i.fulfillment!='cancelled' "+
            "THEN i.quantity ELSE 0 END),0) AS units,"+
            "COALESCE(SUM(CASE WHEN "+
            "o.id IS NOT NULL AND "+
            "i.fulfillment!='cancelled' "+
            "THEN i.quantity*i.unit_price "+
            "ELSE 0 END),0) AS gross "+
            "FROM marketplace_products p "+
            "JOIN marketplace_shops sh "+
            "ON sh.id=p.shop_id "+
            "LEFT JOIN marketplace_order_items i "+
            "ON i.product_id=p.id "+
            "AND i.seller_id=@sellerId "+
            "LEFT JOIN marketplace_orders o "+
            "ON o.id=i.order_id "+
            "AND o.currency=@currency "+
            "AND "+dateExpression+">=@start "+
            "AND "+dateExpression+"<@end "+
            "WHERE sh.seller_id=@sellerId "+
            "AND p.currency=@currency "+
            "AND p.status!='archived' "+
            "AND (@shopId IS NULL OR sh.id=@shopId) "+
            "GROUP BY p.id "+
            "ORDER BY units DESC,p.id ASC"
        ).all(params);

        const promotions=db.prepare(
            "SELECT "+
            "COUNT(DISTINCT pi.promotion_id) "+
            "AS promotionsUsed,"+
            "COUNT(DISTINCT CASE WHEN "+
            "pi.promotion_id IS NOT NULL "+
            "THEN o.id END) AS promotedOrders,"+
            "COALESCE(SUM(pi.discount),0) "+
            "AS productDiscounts "+
            scope().replace(
                "WHERE i.seller_id",
                "LEFT JOIN marketplace_promotion_items pi "+
                "ON pi.order_item_id=i.id "+
                "WHERE i.seller_id"
            )+
            " AND i.fulfillment!='cancelled'"
        ).get(params);

        const shops=db.prepare(
            "SELECT id,name FROM marketplace_shops "+
            "WHERE seller_id=? ORDER BY name"
        ).all(sellerId);

        return {

            simulated:true,

            timezone:"UTC",

            period:config,

            current:{

                ...current,

                estimatedNet:
                    current.gross-current.commissions,

                cancellationRate:
                    current.orderLines
                    ?Math.round(
                        current.cancelledLines/
                        current.orderLines*10000
                    )/100
                    :0
            },

            previous,

            comparison:{

                gross:variation(
                    current.gross,previous.gross
                ),

                orders:variation(
                    current.orders,previous.orders
                ),

                units:variation(
                    current.units,previous.units
                ),

                customers:variation(
                    current.customers,previous.customers
                )
            },

            daily,

            topProducts:products.slice(0,10),

            lowPerformers:[...products]
                .sort((a,b)=>
                    a.units-b.units||a.id-b.id
                ).slice(0,10),

            lowStock:products
                .filter(p=>p.stock<=5)
                .sort((a,b)=>a.stock-b.stock)
                .slice(0,50),

            promotions,

            shops,

            walletScope:"seller",

            wallet:finance.balance(
                sellerId,config.currency
            )
        };
    }

    function csv(sellerId,input){

        const data=dashboard(sellerId,input);

        const rows=[
            "Date;Devise;Montant_commandes_simulees;Commandes"
        ];

        for(const day of data.daily){

            const amount=data.period.currency==="EUR"
                ?(day.gross/100).toFixed(2)
                :String(day.gross);

            rows.push([
                day.day,
                data.period.currency,
                amount,
                day.orders
            ].join(";"));
        }

        return "\uFEFF"+rows.join("\r\n");
    }

    return {dashboard,csv};
};
