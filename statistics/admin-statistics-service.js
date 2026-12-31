
"use strict";

const {
    createFinancialHold
}=require("../finance/financial-hold");

module.exports=function createAdminStatistics(db){

    const finance=createFinancialHold(db);

    const dateExpression=
        "CASE WHEN typeof(o.created_at) "+
        "IN ('integer','real') "+
        "THEN CAST(o.created_at AS INTEGER) "+
        "ELSE unixepoch(o.created_at) END";

    function dashboard(input={}){

        const days=Number(input.days??30);

        const currency=input.currency??"XOF";

        if(
            ![7,30,90,365].includes(days) ||
            !["EUR","XOF"].includes(currency)
        ){

            const error=new Error(
                "Parametres statistiques invalides"
            );

            error.status=400;

            throw error;
        }

        const end=
            Math.floor(Date.now()/86400000)*86400+
            86400;

        const start=end-days*86400;

        const params={currency,start,end};

        function scope(joins=""){

            return (
                " FROM marketplace_order_items i "+
                "JOIN marketplace_orders o "+
                "ON o.id=i.order_id "+
                joins+
                " WHERE o.currency=@currency "+
                "AND "+dateExpression+">=@start "+
                "AND "+dateExpression+"<@end "
            );
        }

        function aggregate(parameters){

            return db.prepare(
                "SELECT "+
                "COUNT(DISTINCT o.id) AS orders,"+
                "COUNT(DISTINCT CASE WHEN "+
                "i.fulfillment!='cancelled' "+
                "THEN o.user_id END) AS customers,"+
                "COUNT(DISTINCT CASE WHEN "+
                "i.fulfillment!='cancelled' "+
                "THEN i.seller_id END) AS sellers,"+
                "COALESCE(SUM(CASE WHEN "+
                "i.fulfillment!='cancelled' "+
                "THEN i.quantity ELSE 0 END),0) "+
                "AS units,"+
                "COALESCE(SUM(CASE WHEN "+
                "i.fulfillment!='cancelled' "+
                "THEN i.quantity*i.unit_price "+
                "ELSE 0 END),0) AS gross,"+
                "COALESCE(SUM(CASE WHEN "+
                "i.fulfillment!='cancelled' "+
                "THEN i.commission ELSE 0 END),0) "+
                "AS commissions,"+
                "COALESCE(SUM(CASE WHEN "+
                "i.fulfillment='delivered' "+
                "THEN i.commission ELSE 0 END),0) "+
                "AS deliveredCommissions,"+
                "COUNT(*) AS orderLines,"+
                "COALESCE(SUM(CASE WHEN "+
                "i.fulfillment='cancelled' "+
                "THEN 1 ELSE 0 END),0) "+
                "AS cancelledLines"+
                scope()
            ).get(parameters);
        }

        const current=aggregate(params);

        const previous=aggregate({

            currency,

            start:start-days*86400,

            end:start
        });

        function variation(a,b){

            if(b===0)
                return a===0?0:null;

            return Math.round(
                (a-b)/b*10000
            )/100;
        }

        const rows=db.prepare(
            "SELECT strftime('%Y-%m-%d',"+
            dateExpression+",'unixepoch') AS day,"+
            "COALESCE(SUM(i.quantity*i.unit_price),0) "+
            "AS gross,"+
            "COALESCE(SUM(i.commission),0) "+
            "AS commissions,"+
            "COUNT(DISTINCT o.id) AS orders"+
            scope()+
            "AND i.fulfillment!='cancelled' "+
            "GROUP BY day ORDER BY day"
        ).all(params);

        const map=new Map(
            rows.map(row=>[row.day,row])
        );

        const daily=[];

        for(let time=start;time<end;time+=86400){

            const day=new Date(time*1000)
                .toISOString().slice(0,10);

            daily.push(
                map.get(day)||
                {
                    day,
                    gross:0,
                    commissions:0,
                    orders:0
                }
            );
        }

        const topSellers=db.prepare(
            "SELECT s.id,s.business_name AS name,"+
            "SUM(i.quantity*i.unit_price) AS gross,"+
            "SUM(i.commission) AS commissions,"+
            "SUM(i.quantity) AS units,"+
            "COUNT(DISTINCT o.id) AS orders "+
            scope(
                "JOIN marketplace_sellers s "+
                "ON s.id=i.seller_id"
            )+
            "AND i.fulfillment!='cancelled' "+
            "GROUP BY s.id "+
            "ORDER BY gross DESC,s.id LIMIT 20"
        ).all(params);

        const topProducts=db.prepare(
            "SELECT p.id,p.name,"+
            "SUM(i.quantity) AS units,"+
            "SUM(i.quantity*i.unit_price) AS gross "+
            scope(
                "JOIN marketplace_products p "+
                "ON p.id=i.product_id"
            )+
            "AND i.fulfillment!='cancelled' "+
            "GROUP BY p.id "+
            "ORDER BY units DESC,p.id LIMIT 20"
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
            scope(
                "LEFT JOIN marketplace_promotion_items pi "+
                "ON pi.order_item_id=i.id"
            )+
            "AND i.fulfillment!='cancelled'"
        ).get(params);

        const fulfillment=db.prepare(
            "SELECT i.fulfillment AS status,"+
            "COUNT(*) AS lines "+
            scope()+
            "GROUP BY i.fulfillment"
        ).all(params);

        const queries={

            users:
                "SELECT COUNT(*) AS n FROM marketplace_users",

            activeUsers:
                "SELECT COUNT(*) AS n FROM marketplace_users "+
                "WHERE status='active'",

            approvedSellers:
                "SELECT COUNT(*) AS n FROM marketplace_sellers "+
                "WHERE status='approved'",

            pendingSellers:
                "SELECT COUNT(*) AS n FROM marketplace_sellers "+
                "WHERE status='pending'",

            activeShops:
                "SELECT COUNT(*) AS n FROM marketplace_shops "+
                "WHERE status='active'",

            approvedProducts:
                "SELECT COUNT(*) AS n FROM marketplace_products "+
                "WHERE status='approved'",

            pendingProducts:
                "SELECT COUNT(*) AS n FROM marketplace_products "+
                "WHERE status='pending'",

            activeClaims:
                "SELECT COUNT(*) AS n FROM marketplace_claims "+
                "WHERE status IN "+
                "('pending','seller_replied','escalated','approved')",

            pendingReports:
                "SELECT COUNT(*) AS n FROM marketplace_message_reports "+
                "WHERE status='pending'"
        };

        const counts={};

        for(const [key,sql] of Object.entries(queries)){

            counts[key]=db.prepare(sql).get().n;
        }

        const lowStock=db.prepare(
            "SELECT p.id,p.name,p.stock,"+
            "sh.name AS shop_name "+
            "FROM marketplace_products p "+
            "JOIN marketplace_shops sh "+
            "ON sh.id=p.shop_id "+
            "WHERE p.currency=? "+
            "AND p.status='approved' "+
            "AND sh.status='active' "+
            "AND p.stock<=5 "+
            "ORDER BY p.stock,p.id LIMIT 50"
        ).all(currency);

        return {

            simulated:true,

            timezone:"UTC",

            period:{days,currency},

            current:{

                ...current,

                estimatedSellerRevenue:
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

                commissions:variation(
                    current.commissions,
                    previous.commissions
                ),

                orders:variation(
                    current.orders,previous.orders
                )
            },

            daily,

            topSellers,

            topProducts,

            promotions,

            fulfillment,

            counts,

            lowStock,

            financialProtection:
                finance.summary(currency)
        };
    }

    return {dashboard};
};
