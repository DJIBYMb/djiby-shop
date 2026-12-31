"use strict";

const express = require("express");

const {
    createStripeTestFinancialService
} = require("./stripe-test-policy");

const {
    createStripeTestWallet
} = require("./stripe-test-wallet");

function createStripeTestFinancialRoutes(ctx) {

    const {
        db,
        auth,
        approvedSeller
    } = ctx;

    if (

        !db ||

        typeof auth !== "function" ||

        typeof approvedSeller !== "function"

    ) {

        throw new Error(
            "FINANCIAL_ROUTE_DEPENDENCIES_REQUIRED"
        );
    }

    const service =
        createStripeTestFinancialService(db);

    const wallet =
        createStripeTestWallet(db);

    const router = express.Router();

    router.use((req,res,next)=>{

        res.setHeader(
            "Cache-Control",
            "no-store"
        );

        next();
    });

    function sellerId(req) {

        const id = req.seller?.id;

        if (
            !Number.isSafeInteger(id) ||
            id <= 0
        ) {

            throw new Error(
                "SELLER_ACCESS_DENIED"
            );
        }

        return id;
    }

    function currency(value) {

        if (!["EUR","XOF"].includes(value)) {

            throw new Error(
                "INVALID_CURRENCY"
            );
        }

        return value;
    }

    function failure(res,error) {

        const known = {

            SELLER_ACCESS_DENIED:403,

            INVALID_CURRENCY:400,

            WALLET_REVIEW_REQUIRED:409,

            SETTLEMENT_TOTAL_MISMATCH:409,

            INVALID_RELEASE_RECORD:409,

            INVALID_REFUND_RECORD:409
        };

        const status =
            known[error.message] || 500;

        return res.status(status).json({

            error:status === 500
                ? "FINANCIAL_SERVICE_UNAVAILABLE"
                : error.message,

            testMode:true,

            withdrawalsEnabled:false
        });
    }

    router.get(
        "/seller/wallet",

        auth,

        approvedSeller,

        (req,res)=>{

            try {

                const id = sellerId(req);

                const balances = db.transaction(()=>[

                    service.balance(id,"EUR"),

                    service.balance(id,"XOF")

                ])();

                return res.json({

                    balances,

                    testMode:true,

                    realFundsAvailable:false,

                    withdrawalsEnabled:false
                });

            } catch(error) {

                return failure(res,error);
            }
        }
    );

    router.get(
        "/seller/wallet/history",

        auth,

        approvedSeller,

        (req,res)=>{

            try {

                const id = sellerId(req);

                const selected =
                    currency(req.query.currency);

                const result = db.transaction(()=>{

                    const balance =
                        service.balance(id,selected);

                    const items =
                        wallet.history(id,selected);

                    return {

                        sellerId:id,

                        currency:selected,

                        items,

                        balance,

                        testMode:true,

                        withdrawalsEnabled:false
                    };

                })();

                return res.json(result);

            } catch(error) {

                return failure(res,error);
            }
        }
    );

    router.post(
        "/seller/wallet/reconcile",

        auth,

        approvedSeller,

        (req,res)=>{

            try {

                const id = sellerId(req);

                const selected =
                    currency(req.body?.currency);

                if (

                    Object.keys(req.body || {})
                        .some(key=>key !== "currency")

                ) {

                    return res.status(400).json({

                        error:"UNEXPECTED_FIELDS",

                        testMode:true
                    });
                }

                const result =
                    service.reconcileSeller(
                        id,
                        selected
                    );

                return res.json(result);

            } catch(error) {

                return failure(res,error);
            }
        }
    );

    return router;
}

module.exports = {

    createStripeTestFinancialRoutes
};