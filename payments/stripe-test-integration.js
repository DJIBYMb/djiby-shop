"use strict";

const express = require("express");

const {
    createStripeTestRoutes
} = require("./stripe-test-routes");

const installed = new WeakSet();

function prepareStripeIntegration(app, options = {}) {

    if (installed.has(app)) {
        throw new Error("STRIPE_ALREADY_INSTALLED");
    }

    const enabled = options.enabled === true;

    if (options.realPaymentsEnabled === true) {
        throw new Error("REAL_PAYMENTS_FORBIDDEN");
    }

    if (!enabled) {

        installed.add(app);

        app.post(
            "/api/v3/stripe-test/webhook",
            (req,res) => {

                res.status(503).json({
                    error:"STRIPE_TEST_DISABLED"
                });
            }
        );

        return Object.freeze({

            enabled:false,

            mountRoutes() {

                app.use(
                    "/api/v3/stripe-test",
                    (req,res) => {

                        res.setHeader(
                            "Cache-Control",
                            "no-store"
                        );

                        res.status(503).json({
                            error:"STRIPE_TEST_DISABLED",
                            testMode:true,
                            realPaymentsEnabled:false
                        });
                    }
                );
            }
        });
    }

    const {
        db,
        auth,
        approvedSeller,
        secretKey,
        webhookSecret
    } = options;

    if (
        typeof secretKey !== "string" ||
        !/^sk_test_[A-Za-z0-9_]+$/.test(secretKey)
    ) {
        throw new Error("STRIPE_TEST_KEY_REQUIRED");
    }

    if (
        typeof webhookSecret !== "string" ||
        !/^whsec_[A-Za-z0-9_]+$/.test(webhookSecret)
    ) {
        throw new Error("WEBHOOK_SECRET_REQUIRED");
    }

    if (
        !db ||
        typeof auth !== "function" ||
        typeof approvedSeller !== "function"
    ) {
        throw new Error("STRIPE_DEPENDENCIES_REQUIRED");
    }

    const routes = createStripeTestRoutes({
        db,
        auth,
        approvedSeller,
        secretKey,
        webhookSecret
    });

    installed.add(app);

    app.post(
        "/api/v3/stripe-test/webhook",

        express.raw({
            type:"application/json",
            limit:"256kb",
            inflate:false
        }),

        (req,res,next) => {

            res.setHeader(
                "Cache-Control",
                "no-store"
            );

            if (!Buffer.isBuffer(req.body)) {

                return res.status(400).json({
                    error:"RAW_BODY_REQUIRED"
                });
            }

            return routes.webhook(req,res,next);
        }
    );

    let mounted = false;

    function mountRoutes() {

        if (mounted) {
            throw new Error("STRIPE_ROUTES_ALREADY_MOUNTED");
        }

        app.use(
            "/api/v3/stripe-test",
            routes.router
        );

        mounted = true;
    }

    return Object.freeze({
        enabled:true,
        testMode:true,
        realPaymentsEnabled:false,
        withdrawalsEnabled:false,
        mountRoutes,
        finance:routes.finance
    });
}

module.exports = {
    prepareStripeIntegration
};