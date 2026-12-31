
"use strict";

const {migrateClaims} = require("./migrate-claims");
const {createClaimService} = require("./claim-service");

const {createRequireAdmin} = require(
    "../authentication/middleware/require-admin"
);

const {createRequireRecentMfa} = require(
    "../authentication/middleware/require-recent-mfa"
);

function installClaimRoutes(ctx) {

    const {app,db,auth,approvedSeller,route} = ctx;

    migrateClaims(db);

    const service = createClaimService(db);
    const requireAdmin = createRequireAdmin(db);
    const recentMfa = createRequireRecentMfa(db);

    function send(res,result,status=200) {

        if (result.error) {

            const code = result.error === "NOT_FOUND"
                ? 404
                : result.error.startsWith("INVALID")
                    ? 400 : 409;

            return res.status(code).json(result);
        }

        return res.status(status).json(result);
    }

    app.post("/api/v3/claims",auth,route((req,res)=>{
        return send(res,service.create(req.user.id,req.body),201);
    }));

    app.get("/api/v3/claims",auth,route((req,res)=>{
        return res.json(service.list(req.user.id,"buyer"));
    }));

    app.get("/api/v3/claims/:id",auth,route((req,res)=>{
        return send(res,service.details(
            Number(req.params.id),req.user.id,"buyer"
        ));
    }));

    app.post("/api/v3/claims/:id/messages",auth,route((req,res)=>{
        return send(res,service.reply(
            Number(req.params.id),req.user.id,
            "buyer",req.body.message
        ));
    }));

    app.post("/api/v3/claims/:id/escalate",auth,route((req,res)=>{
        return send(res,service.escalate(
            Number(req.params.id),req.user.id
        ));
    }));

    app.get("/api/v3/seller/claims",
        auth,approvedSeller,route((req,res)=>{
            return res.json(service.list(req.user.id,"seller"));
        })
    );

    app.get("/api/v3/seller/claims/:id",
        auth,approvedSeller,route((req,res)=>{
            return send(res,service.details(
                Number(req.params.id),req.user.id,"seller"
            ));
        })
    );

    app.post("/api/v3/seller/claims/:id/messages",
        auth,approvedSeller,route((req,res)=>{
            return send(res,service.reply(
                Number(req.params.id),req.user.id,
                "seller",req.body.message
            ));
        })
    );

    app.get("/api/v3/admin/claims",
        requireAdmin("orders.read"),route((req,res)=>{
            return res.json(service.adminList(
                Number(req.query.before)
            ));
        })
    );

    app.get("/api/v3/admin/claims/:id",
        requireAdmin("orders.read"),route((req,res)=>{
            return send(res,service.details(
                Number(req.params.id),
                req.marketplaceAdmin.userId,"admin"
            ));
        })
    );

    app.patch("/api/v3/admin/claims/:id",
        requireAdmin("admins.manage"),recentMfa,
        route((req,res)=>{
            return send(res,service.decide(
                Number(req.params.id),
                req.marketplaceAdmin.userId,req.body
            ));
        })
    );

    app.post("/api/v3/admin/claims/:id/refund",
        requireAdmin("admins.manage"),recentMfa,
        route((req,res)=>{
            /* SUNUSHOP_FINAL_34B */

            return res.status(503).json({

                error:"REFUNDS_TEMPORARILY_DISABLED",

                message:"Traitement financier des remboursements temporairement suspendu.",

                automaticRefundsEnabled:false
            });
        })
    );
}

module.exports = {installClaimRoutes};
