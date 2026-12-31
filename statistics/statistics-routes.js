
"use strict";

const createStatistics=require(
    "./statistics-service"
);

const {
    createRequireAdmin
}=require("../authentication/middleware/require-admin");

module.exports=function installStatistics({
    app,db,auth,approvedSeller
}){

    const service=createStatistics(db);
    const adminStatistics=require("./admin-statistics-service")(db);


    const requireAdmin=createRequireAdmin(db);

    function wrap(fn){

        return (req,res,next)=>{

            try{

                res.setHeader(
                    "Cache-Control","private, no-store"
                );

                fn(req,res);

            }catch(error){

                if([400,403,404].includes(error.status)){

                    return res.status(error.status)
                        .json({error:error.message});
                }

                next(error);
            }
        };
    }

    app.get(
        "/api/v3/seller/statistics",
        auth,
        approvedSeller,
        wrap((req,res)=>{

            res.json(
                service.dashboard(
                    req.seller.id,req.query
                )
            );
        })
    );

    app.get(
        "/api/v3/seller/statistics/export",
        auth,
        approvedSeller,
        wrap((req,res)=>{

            const content=service.csv(
                req.seller.id,req.query
            );

            res.setHeader(
                "Content-Type","text/csv; charset=utf-8"
            );

            res.setHeader(
                "Content-Disposition",
                'attachment; filename="sunushop-statistiques.csv"'
            );

            res.send(content);
        })
    );

    app.get(
        "/api/v3/admin/statistics/dashboard",
        requireAdmin("orders.read"),
        wrap((req,res)=>{
            res.set("Cache-Control","private, no-store");
            res.json(adminStatistics.dashboard(req.query));
        })
    );

    app.get(
        "/api/v3/admin/statistics",
        requireAdmin("orders.read"),
        wrap((req,res)=>{

            const currency=req.query.currency||"XOF";

            if(!["EUR","XOF"].includes(currency)){

                return res.status(400)
                    .json({error:"Devise invalide"});
            }

            const days=Number(req.query.days||30);

            if(![7,30,90,365].includes(days)){

                return res.status(400)
                    .json({error:"Periode invalide"});
            }

            const end=
                Math.floor(Date.now()/86400000)*86400+
                86400;

            const start=end-days*86400;

            const result=db.prepare(
                "SELECT "+
                "COUNT(DISTINCT o.id) AS orders,"+
                "COUNT(DISTINCT o.user_id) AS customers,"+
                "COUNT(DISTINCT i.seller_id) AS sellers,"+
                "COALESCE(SUM(i.quantity),0) AS units,"+
                "COALESCE(SUM(i.quantity*i.unit_price),0) "+
                "AS gross,"+
                "COALESCE(SUM(i.commission),0) "+
                "AS commissions "+
                "FROM marketplace_orders o "+
                "JOIN marketplace_order_items i "+
                "ON i.order_id=o.id "+
                "WHERE o.currency=? "+
                "AND i.fulfillment!='cancelled' "+
                "AND CASE WHEN typeof(o.created_at) "+
                "IN ('integer','real') "+
                "THEN CAST(o.created_at AS INTEGER) "+
                "ELSE unixepoch(o.created_at) END>=? "+
                "AND CASE WHEN typeof(o.created_at) "+
                "IN ('integer','real') "+
                "THEN CAST(o.created_at AS INTEGER) "+
                "ELSE unixepoch(o.created_at) END<?"
            ).get(currency,start,end);

            res.json({

                simulated:true,

                currency,days,

                ...result
            });
        })
    );
};
