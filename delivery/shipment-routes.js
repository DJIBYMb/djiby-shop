"use strict";

const createShipmentService=
    require("./shipment-service");

const {createRequireAdmin}=
    require("../authentication/middleware/require-admin");

function installShipmentRoutes(ctx){

    const {
        app,db,auth,approvedSeller,route
    }=ctx;

    const shipments=createShipmentService(db);

    const requireAdmin=createRequireAdmin(db);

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

    function handle(fn){

        return route((req,res)=>{

            try{

                return fn(req,res);

            }catch(error){

                /* SUNUSHOP_FINAL_34B */

                if (
                    error.message ===
                    "STRIPE_TEST_PAYMENT_REQUIRED"
                ) {

                    return res.status(409).json({

                        error:"Paiement Stripe non confirme",

                        code:"STRIPE_TEST_PAYMENT_REQUIRED"
                    });
                }

                if([400,403,404,409].includes(error.status)){

                    return res.status(
                        error.status
                    ).json({

                        error:error.message

                    });

                }

                throw error;

            }

        });

    }

    app.get(
        "/api/v3/shipments/:id",
        auth,
        handle((req,res)=>{

            const shipmentId=id(req.params.id);

            if(!shipmentId)
                return res.status(400).json({
                    error:"Colis invalide"
                });

            const result=shipments.buyerDetails(
                req.user.id,shipmentId
            );

            if(!result)
                return res.status(404).json({
                    error:"Colis inaccessible"
                });

            res.json(result);

        })
    );

    app.get(
        "/api/v3/seller/shipments/:id",
        auth,
        approvedSeller,
        handle((req,res)=>{

            const shipmentId=id(req.params.id);

            if(!shipmentId)
                return res.status(400).json({
                    error:"Colis invalide"
                });

            const result=shipments.sellerDetails(
                req.seller.id,shipmentId
            );

            if(!result)
                return res.status(404).json({
                    error:"Colis inaccessible"
                });

            res.json(result);

        })
    );

    app.patch(
        "/api/v3/seller/shipments/:id/status",
        auth,
        approvedSeller,
        handle((req,res)=>{

            const shipmentId=id(req.params.id);

            if(!shipmentId)
                return res.status(400).json({
                    error:"Colis invalide"
                });

            res.json(

                shipments.sellerUpdate(

                    req.seller.id,

                    shipmentId,

                    req.body

                )

            );

        })
    );

    app.post(
        "/api/v3/shipments/:id/confirm-delivery",
        auth,
        handle((req,res)=>{

            const shipmentId=id(req.params.id);

            if(!shipmentId)
                return res.status(400).json({
                    error:"Colis invalide"
                });

            res.json(

                shipments.confirmDelivery(

                    req.user.id,

                    shipmentId

                )

            );

        })
    );

    app.get(
        "/api/v3/admin/shipments",
        requireAdmin("orders.read"),
        handle((req,res)=>{

            const limit=req.query.limit===undefined

                ? 100

                : id(req.query.limit);

            const before=req.query.before===undefined

                ? null

                : id(req.query.before);

            if(!limit ||
               (req.query.before!==undefined && !before)){

                return res.status(400).json({
                    error:"Pagination invalide"
                });

            }

            res.json(

                shipments.adminList(limit,before)

            );

        })
    );

}

module.exports={installShipmentRoutes};