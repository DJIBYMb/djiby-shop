
"use strict";

const createService=require("./promotion-service");

const {createRequireAdmin}=require(
    "../authentication/middleware/require-admin"
);

const {createRequireRecentMfa}=require(
    "../authentication/middleware/require-recent-mfa"
);

function installPromotionRoutes(ctx){

    const {app,db,auth,approvedSeller,route}=ctx;

    const service=createService(db);

    const admin=createRequireAdmin(db);
    const mfa=createRequireRecentMfa(db);

    function handle(fn){

        return route((req,res)=>{

            try{

                return fn(req,res);

            }catch(error){

                if([400,403,404,409].includes(error.status))
                    return res.status(error.status)
                        .json({error:error.message});

                throw error;
            }
        });
    }

    function id(req){

        const value=Number(req.params.id);

        if(!Number.isSafeInteger(value) || value<1){

            const error=new Error("Identifiant invalide");
            error.status=400;
            throw error;
        }

        return value;
    }

    app.get(
        "/api/v3/seller/promotions",
        auth,approvedSeller,
        handle((req,res)=>{

            res.json(service.list(req.seller.id));
        })
    );

    app.post(
        "/api/v3/seller/promotions",
        auth,approvedSeller,
        handle((req,res)=>{

            res.status(201).json(
                service.create(
                    req.user.id,req.seller.id,req.body
                )
            );
        })
    );

    app.patch(
        "/api/v3/seller/promotions/:id/disable",
        auth,approvedSeller,
        handle((req,res)=>{

            res.json(service.disable(
                id(req),req.seller.id
            ));
        })
    );

    app.get(
        "/api/v3/admin/promotions",
        admin("admins.manage"),
        handle((req,res)=>{

            res.json(service.list(null));
        })
    );

    app.patch(
        "/api/v3/admin/promotions/:id/disable",
        admin("admins.manage"),mfa,
        handle((req,res)=>{

            res.json(service.disable(id(req),null));
        })
    );

}

module.exports={installPromotionRoutes};

/* SUNUSHOP_PROMOTIONS_27B */
