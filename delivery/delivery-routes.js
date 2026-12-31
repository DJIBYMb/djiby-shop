"use strict";

const {createDelivery}=require("./index");

const createCheckoutService=
    require("./checkout-service");

function installDeliveryRoutes(ctx){

    const {
        app,db,auth,approvedSeller,route
    }=ctx;

    const delivery=createDelivery(db);

    require("./shipment-routes")
        .installShipmentRoutes(ctx);


    const checkout=createCheckoutService(
        db,delivery
    );

    function id(value){

        if(typeof value==="string" &&
           !/^[1-9]\d*$/.test(value)){

            return null;

        }

        const number=Number(value);

        return Number.isSafeInteger(number) &&
            number>0
                ? number
                : null;

    }

    function fail(res,status,error){

        return res.status(status).json({error});

    }

    function handle(fn){

        return route((req,res)=>{

            try{

                return fn(req,res);

            }catch(error){

                if([400,403,404,409].includes(error.status)){

                    return fail(
                        res,
                        error.status,
                        error.message
                    );

                }

                throw error;

            }

        });

    }

    app.get(
        "/api/v3/addresses",
        auth,
        handle((req,res)=>{

            res.json(
                delivery.addresses.list(req.user.id)
            );

        })
    );

    app.post(
        "/api/v3/addresses",
        auth,
        handle((req,res)=>{

            res.status(201).json(
                delivery.addresses.create(
                    req.user.id,req.body
                )
            );

        })
    );

    app.put(
        "/api/v3/addresses/:id",
        auth,
        handle((req,res)=>{

            const addressId=id(req.params.id);

            if(!addressId)
                return fail(res,400,"Adresse invalide");

            const result=delivery.addresses.update(
                req.user.id,
                addressId,
                req.body
            );

            if(!result)
                return fail(res,404,"Adresse inaccessible");

            res.json(result);

        })
    );

    app.patch(
        "/api/v3/addresses/:id/default",
        auth,
        handle((req,res)=>{

            const addressId=id(req.params.id);

            if(!addressId)
                return fail(res,400,"Adresse invalide");

            if(!delivery.addresses.setDefault(
                req.user.id,addressId
            )){

                return fail(
                    res,404,"Adresse inaccessible"
                );

            }

            res.json({ok:true});

        })
    );

    app.delete(
        "/api/v3/addresses/:id",
        auth,
        handle((req,res)=>{

            const addressId=id(req.params.id);

            if(!addressId)
                return fail(res,400,"Adresse invalide");

            if(!delivery.addresses.remove(
                req.user.id,addressId
            )){

                return fail(
                    res,404,"Adresse inaccessible"
                );

            }

            res.json({ok:true});

        })
    );

    app.get(
        "/api/v3/seller/shops/:id/delivery-rates",
        auth,
        approvedSeller,
        handle((req,res)=>{

            const shopId=id(req.params.id);

            if(!shopId)
                return fail(res,400,"Boutique invalide");

            const rates=delivery.rates.list(
                req.seller.id,shopId
            );

            if(!rates)
                return fail(res,404,"Boutique inaccessible");

            res.json(rates);

        })
    );

    app.put(
        "/api/v3/seller/shops/:id/delivery-rates",
        auth,
        approvedSeller,
        handle((req,res)=>{

            const shopId=id(req.params.id);

            if(!shopId)
                return fail(res,400,"Boutique invalide");

            const result=delivery.rates.save(
                req.seller.id,
                shopId,
                req.body
            );

            if(!result)
                return fail(res,404,"Boutique inaccessible");

            res.json(result);

        })
    );

    app.get("/api/v3/pickup-options",auth,handle((req,res)=>{
        res.json(db.prepare(`SELECT DISTINCT s.id AS shop_id,s.name AS shop_name,p.address,p.opening_hours FROM marketplace_cart c JOIN marketplace_products x ON x.id=c.product_id JOIN marketplace_shops s ON s.id=x.shop_id JOIN marketplace_pickup_settings p ON p.shop_id=s.id AND p.enabled=1 WHERE c.user_id=? ORDER BY s.id`).all(req.user.id));
    }));
    app.post(
        "/api/v3/delivery/quote",
        auth,
        handle((req,res)=>{

            const addressId=req.body.addressId===null ? null : id(req.body.addressId);

            if(!addressId && req.body.addressId!==null)
                return fail(res,400,"Adresse invalide");

            res.json(
                checkout.preview(
                    req.user.id,addressId,req.body.pickupShops ?? [],req.body.promotionCode ?? null
                )
            );

        })
    );

    app.post(
        "/api/v3/checkout",
        auth,
        handle((req,res)=>{

            const addressId=req.body.addressId===null ? null : id(req.body.addressId);

            if(!addressId && req.body.addressId!==null)
                return fail(res,400,"Adresse invalide");

            const result=checkout.checkout(

                req.user.id,
                addressId,
                req.headers["idempotency-key"],
                req.body.quoteHash,req.body.pickupShops ?? [],req.body.promotionCode ?? null

            );

            res.status(201).json(result);

        })
    );

    app.get(
        "/api/v3/shipments",
        auth,
        handle((req,res)=>{

            const rows=db.prepare(`
                SELECT sh.*,s.name AS shop_name, EXISTS(SELECT 1 FROM marketplace_pickup_orders p WHERE p.shipment_id=sh.id) AS is_pickup
                FROM marketplace_shipments sh
                JOIN marketplace_orders o
                    ON o.id=sh.order_id
                JOIN marketplace_shops s
                    ON s.id=sh.shop_id
                WHERE o.user_id=?
                ORDER BY sh.id DESC
                LIMIT 200
            `).all(req.user.id);

            res.json(rows.map(row=>({

                ...row,
                address_snapshot:JSON.parse(
                    row.address_snapshot
                )

            })));

        })
    );

    app.get(
        "/api/v3/seller/shipments",
        auth,
        approvedSeller,
        handle((req,res)=>{

            const rows=db.prepare(`
                SELECT sh.*,s.name AS shop_name, EXISTS(SELECT 1 FROM marketplace_pickup_orders p WHERE p.shipment_id=sh.id) AS is_pickup
                FROM marketplace_shipments sh
                JOIN marketplace_shops s
                    ON s.id=sh.shop_id
                WHERE sh.seller_id=?
                ORDER BY sh.id DESC
                LIMIT 200
            `).all(req.seller.id);

            res.json(rows.map(row=>({

                ...row,
                address_snapshot:JSON.parse(
                    row.address_snapshot
                )

            })));

        })
    );

}

module.exports={
    installDeliveryRoutes
};

/* SUNUSHOP_PROMOTIONS_27B */
