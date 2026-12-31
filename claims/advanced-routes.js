
"use strict";

const multer=require("multer");

const {
    migrateAdvancedClaims
}=require("./migrate-advanced");

const {
    createAdvancedClaimService
}=require("./advanced-service");

const {
    createRequireAdmin
}=require("../authentication/middleware/require-admin");

const {
    createRequireRecentMfa
}=require("../authentication/middleware/require-recent-mfa");

function installAdvancedClaimRoutes(ctx){

    const {app,db,auth,approvedSeller,route}=ctx;

    migrateAdvancedClaims(db);

    const service=createAdvancedClaimService(db);

    const requireAdmin=createRequireAdmin(db);
    const recentMfa=createRequireRecentMfa(db);

    const upload=multer({
        storage:multer.memoryStorage(),
        limits:{
            fileSize:5*1024*1024,
            files:1,
            fields:0,
            parts:1
        }
    }).single("evidence");

    function receive(req,res,next){

        upload(req,res,error=>{

            if(error){
                return res.status(400).json({
                    error:"INVALID_UPLOAD"
                });
            }

            if(!req.file){
                return res.status(400).json({
                    error:"IMAGE_REQUIRED"
                });
            }

            next();
        });
    }

    function send(res,result,status=200){

        if(result.error){

            const code=result.error==="NOT_FOUND"
                ?404
                :result.error.startsWith("INVALID")
                    ?400:409;

            return res.status(code).json(result);
        }

        return res.status(status).json(result);
    }

    const groups=[
        {
            prefix:"/api/v3/claims",
            role:"buyer",
            middleware:[auth]
        },
        {
            prefix:"/api/v3/seller/claims",
            role:"seller",
            middleware:[auth,approvedSeller]
        },
        {
            prefix:"/api/v3/admin/claims",
            role:"admin",
            middleware:[requireAdmin("orders.read")]
        }
    ];

    for(const group of groups){

        const userId=req=>group.role==="admin"
            ?req.marketplaceAdmin.userId
            :req.user.id;

        app.get(
            group.prefix+"/:id/advanced",
            ...group.middleware,
            route((req,res)=>send(
                res,
                service.details(
                    Number(req.params.id),
                    userId(req),
                    group.role
                )
            ))
        );

        const uploadPermissions=group.role==="admin"
            ?[requireAdmin("admins.manage"),recentMfa]
            :group.middleware;

        app.post(
            group.prefix+"/:id/evidence",
            ...uploadPermissions,
            receive,
            route((req,res)=>send(
                res,
                service.addEvidence(
                    Number(req.params.id),
                    userId(req),
                    group.role,
                    req.file.buffer
                ),
                201
            ))
        );

        app.get(
            group.prefix+"/:id/evidence/:evidenceId",
            ...group.middleware,
            route((req,res)=>{

                const file=service.getEvidence(
                    Number(req.params.id),
                    Number(req.params.evidenceId),
                    userId(req),
                    group.role
                );

                if(!file){
                    return res.status(404).json({
                        error:"NOT_FOUND"
                    });
                }

                res.setHeader("Cache-Control","no-store");
                res.setHeader("X-Content-Type-Options","nosniff");
                res.setHeader("Content-Type","application/octet-stream");

                res.setHeader(
                    "Content-Disposition",
                    file.mime_type==="image/png"
                        ?'attachment; filename="preuve.png"'
                        :'attachment; filename="preuve.jpg"'
                );

                res.send(file.content);
            })
        );
    }

    app.put(
        "/api/v3/claims/:id/category",
        auth,
        route((req,res)=>send(
            res,
            service.setCategory(
                Number(req.params.id),
                req.user.id,
                req.body.category
            )
        ))
    );

    app.post(
        "/api/v3/claims/:id/reopen",
        auth,
        route((req,res)=>send(
            res,
            service.requestReopening(
                Number(req.params.id),
                req.user.id,
                req.body.reason
            )
        ))
    );

    app.post(
        "/api/v3/admin/claims/:id/mediation",
        requireAdmin("admins.manage"),
        recentMfa,
        route((req,res)=>send(
            res,
            service.adminMessage(
                Number(req.params.id),
                req.marketplaceAdmin.userId,
                req.body.message
            )
        ))
    );

    app.patch(
        "/api/v3/admin/claims/:id/reopening",
        requireAdmin("admins.manage"),
        recentMfa,
        route((req,res)=>send(
            res,
            service.decideReopening(
                Number(req.params.id),
                req.marketplaceAdmin.userId,
                req.body
            )
        ))
    );

    app.get(
        "/api/v3/admin/claims-dashboard",
        requireAdmin("orders.read"),
        route((req,res)=>res.json(
            service.dashboard()
        ))
    );
}

module.exports={installAdvancedClaimRoutes};
