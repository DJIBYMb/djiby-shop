
"use strict";

const createCatalogService=require("./catalog-service");

module.exports=function installCatalogRoutes(app,db){

    const catalog=createCatalogService(db);

    const select=
        "SELECT p.id,p.shop_id,p.name,p.description,"+
        "p.category,p.price,p.currency,p.stock,"+
        "s.name AS shop_name "+
        "FROM marketplace_products p "+
        "JOIN marketplace_shops s ON s.id=p.shop_id "+
        "JOIN marketplace_sellers v ON v.id=s.seller_id "+
        "JOIN marketplace_users u ON u.id=v.user_id "+
        "WHERE p.status='approved' "+
        "AND s.status='active' "+
        "AND v.status='approved' "+
        "AND u.status='active' ";

    app.get("/api/v3/catalog/promotions",(req,res)=>{

        const rows=db.prepare(
            select+
            "AND p.stock>0 "+
            "AND EXISTS ("+
            "SELECT 1 FROM marketplace_promotions m "+
            "WHERE m.shop_id=p.shop_id "+
            "AND m.currency=p.currency "+
            "AND (m.product_id IS NULL OR m.product_id=p.id) "+
            "AND m.status='active' "+
            "AND m.starts_at<=unixepoch() "+
            "AND m.ends_at>unixepoch() "+
            "AND (SELECT COUNT(*) "+
            "FROM marketplace_promotion_uses x "+
            "WHERE x.promotion_id=m.id)<m.max_uses"+
            ") ORDER BY p.id DESC LIMIT 200"
        ).all();

        const result=catalog.offers(rows)
            .filter(p=>p.promotion || p.conditionalOffers.length);

        res.json(result.slice(0,60));
    });

    app.get("/api/v3/catalog/products/:id/promotion",(req,res)=>{

        const id=Number(req.params.id);

        if(!Number.isSafeInteger(id) || id<1)
            return res.status(400).json({
                error:"Identifiant invalide"
            });

        const product=db.prepare(
            select+"AND p.id=?"
        ).get(id);

        if(!product)
            return res.status(404).json({
                error:"Produit inaccessible"
            });

        res.json(catalog.offers([product])[0]);
    });
};

/* SUNUSHOP_PROMOTIONS_27F2 */
