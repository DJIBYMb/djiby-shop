"use strict";

function loadStripeTestSettings(env = process.env) {

    const enabled = env.SUNUSHOP_STRIPE_TEST_ENABLED;

    if (
        env.MARKETPLACE_REAL_PAYMENTS_ENABLED === "true" ||
        env.SUNUSHOP_REAL_PAYMENTS_ENABLED === "true"
    ) {
        throw new Error("REAL_PAYMENTS_FORBIDDEN");
    }

    if (
        enabled !== undefined &&
        enabled !== "true" &&
        enabled !== "false"
    ) {
        throw new Error("INVALID_STRIPE_TEST_FLAG");
    }

    if (enabled !== "true") {

        return Object.freeze({
            enabled:false,
            realPaymentsEnabled:false
        });
    }

    const secretKey =
        env.SUNUSHOP_STRIPE_TEST_TEMP;

    const webhookSecret =
        env.SUNUSHOP_STRIPE_WEBHOOK_TEST_TEMP;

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

    return Object.freeze({
        enabled:true,
        realPaymentsEnabled:false,
        secretKey,
        webhookSecret
    });
}

module.exports = {
    loadStripeTestSettings
};