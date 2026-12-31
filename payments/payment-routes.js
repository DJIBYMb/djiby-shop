
"use strict";

const config = require("./stripe-config");
const {migratePayments} = require("./migrate-payments");
const {createPaymentService} = require("./payment-service");
const {createConnectService} = require("./connect-service");

const {createRequireAdmin} = require(
    "../authentication/middleware/require-admin"
);

const {createRequireRecentMfa} = require(
    "../authentication/middleware/require-recent-mfa"
);

function installPaymentRoutes(ctx) {

    const {app,db,auth,approvedSeller,route} = ctx;

    migratePayments(db);

    const payments = createPaymentService(db);
    const connect = createConnectService(db);

    const requireAdmin = createRequireAdmin(db);
    const recentMfa = createRequireRecentMfa(db);

    function send(res,result) {
        if (result.error) {
            return res.status(
                result.error==="NOT_FOUND" ? 404 : 409
            ).json(result);
        }

        return res.json(result);
    }

    app.get("/api/v3/payments/status",(req,res)=>{
        return res.json(config);
    });

    app.get("/api/v3/seller/stripe/status",
        auth,approvedSeller,route((req,res)=>{
            return send(res,connect.status(req.seller.id));
        })
    );

    app.post("/api/v3/seller/stripe/prepare",
        auth,approvedSeller,route((req,res)=>{
            return send(res,connect.prepare(req.seller.id));
        })
    );

    app.get("/api/v3/seller/payments",
        auth,approvedSeller,route((req,res)=>{
            return res.json(
                payments.sellerTransactions(req.seller.id)
            );
        })
    );

    app.get("/api/v3/admin/payments/summary",
        requireAdmin("orders.read"),route((req,res)=>{
            return res.json(payments.summary());
        })
    );

    app.get("/api/v3/admin/payments/transactions",
        requireAdmin("orders.read"),route((req,res)=>{
            return res.json(payments.listTransactions(
                Number(req.query.before)
            ));
        })
    );

    app.post("/api/v3/admin/payments/simulate/:orderId",
        requireAdmin("admins.manage"),recentMfa,
        route((req,res)=>{
            return send(res,payments.recordOrder(
                Number(req.params.orderId)
            ));
        })
    );

    app.post("/api/v3/payments/stripe/webhook",(req,res)=>{
        return res.status(503).json({
            error:"STRIPE_WEBHOOK_DISABLED"
        });
    });

    return {payments,connect};
}

module.exports = {installPaymentRoutes};
