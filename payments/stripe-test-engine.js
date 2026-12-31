"use strict";

const Stripe = require("stripe");

function createStripeTestEngine(secretKey, webhookSecret) {

    if (
        typeof secretKey !== "string" ||
        !/^sk_test_[A-Za-z0-9_]+$/.test(secretKey)
    ) {
        throw new Error("STRIPE_TEST_KEY_REQUIRED");
    }

    const stripe = new Stripe(secretKey, {
        maxNetworkRetries: 2,
        timeout: 20000
    });

    async function createCheckout({
        orderId,
        reservationId,
        amount,
        currency,
        successUrl,
        cancelUrl
    }) {

        if (!Number.isSafeInteger(orderId) || orderId < 1) {
            throw new Error("INVALID_ORDER");
        }

        if (!Number.isSafeInteger(amount) || amount <= 0) {
            throw new Error("INVALID_AMOUNT");
        }

        if (!["EUR", "XOF"].includes(currency)) {
            throw new Error("INVALID_CURRENCY");
        }

        for (const value of [successUrl, cancelUrl]) {
            const url = new URL(value);

            if (
                url.origin !== "http://127.0.0.1:3300" ||
                url.username ||
                url.password
            ) {
                throw new Error("INVALID_RETURN_URL");
            }
        }

        if (
            typeof reservationId !== "string" ||
            !/^[a-f0-9-]{36}$/.test(reservationId)
        ) {
            throw new Error("INVALID_RESERVATION");
        }

        const session = await stripe.checkout.sessions.create({
            mode: "payment",
            allowed_payment_method_types: ["card"],
            client_reference_id: String(orderId),

            line_items: [{
                price_data: {
                    currency: currency.toLowerCase(),
                    product_data: {
                        name: "Commande SunuShop #" + orderId
                    },
                    unit_amount: amount
                },
                quantity: 1
            }],

            metadata: {
                order_id: String(orderId),
                application: "sunushop",
                environment: "test"
            },

            payment_intent_data: {
                metadata: {
                    order_id: String(orderId),
                    application: "sunushop",
                    environment: "test"
                }
            },

            success_url: successUrl,
            cancel_url: cancelUrl

        }, {
            idempotencyKey: "sunushop-test-checkout-" + reservationId
        });

        if (session.livemode !== false) {
            throw new Error("LIVE_MODE_FORBIDDEN");
        }

        return {
            sessionId: session.id,
            url: session.url,
            testMode: true
        };
    }

    function verifyWebhook(rawBody, signature) {

        if (
            typeof webhookSecret !== "string" ||
            !webhookSecret.startsWith("whsec_")
        ) {
            throw new Error("WEBHOOK_SECRET_REQUIRED");
        }

        if (!Buffer.isBuffer(rawBody)) {
            throw new Error("RAW_BODY_REQUIRED");
        }

        const event = stripe.webhooks.constructEvent(
            rawBody,
            signature,
            webhookSecret
        );

        if (event.livemode !== false) {
            throw new Error("LIVE_EVENT_FORBIDDEN");
        }

        return event;
    }

    async function verifyPayment(sessionId, expectedOrder) {

        if (
            typeof sessionId !== "string" ||
            !sessionId.startsWith("cs_test_")
        ) {
            throw new Error("INVALID_TEST_SESSION");
        }

        const session =
            await stripe.checkout.sessions.retrieve(
                sessionId,
                { expand: ["payment_intent"] }
            );

        const payment = session.payment_intent;

        if (
            session.livemode !== false ||
            session.mode !== "payment" ||
            session.status !== "complete" ||
            session.payment_status !== "paid" ||
            session.metadata?.application !== "sunushop" ||
            session.metadata?.environment !== "test" ||
            session.metadata?.order_id !== String(expectedOrder.id) ||
            session.client_reference_id !== String(expectedOrder.id) ||
            session.amount_total !== expectedOrder.total ||
            session.currency !== expectedOrder.currency.toLowerCase() ||
            !payment ||
            payment.livemode !== false ||
            payment.status !== "succeeded" ||
            payment.amount_received !== expectedOrder.total ||
            payment.currency !== session.currency ||
            payment.metadata?.order_id !== String(expectedOrder.id) ||
            payment.metadata?.application !== "sunushop" ||
            payment.metadata?.environment !== "test"
        ) {
            throw new Error("PAYMENT_VERIFICATION_FAILED");
        }

        return {
            verified: true,
            orderId: expectedOrder.id,
            paymentId: payment.id,
            sessionId: session.id,
            amount: session.amount_total,
            currency: session.currency.toUpperCase(),
            testMode: true
        };
    }

    async function recoverCheckout(sessionId, order) {

        if (
            typeof sessionId !== "string" ||
            !sessionId.startsWith("cs_test_")
        ) {
            throw new Error("INVALID_TEST_SESSION");
        }

        const session =
            await stripe.checkout.sessions.retrieve(sessionId);

        if (
            session.livemode !== false ||
            session.mode !== "payment" ||
            session.metadata?.application !== "sunushop" ||
            session.metadata?.environment !== "test" ||
            session.metadata?.order_id !== String(order.id) ||
            session.client_reference_id !== String(order.id) ||
            session.amount_total !== order.total ||
            session.currency !== order.currency.toLowerCase()
        ) {
            throw new Error("SESSION_VERIFICATION_FAILED");
        }

        return {
            sessionId:session.id,
            status:session.status,
            paymentStatus:session.payment_status,
            url:session.status === "open" ? session.url : null,
            testMode:true
        };
    }

    return Object.freeze({
        recoverCheckout,
        createCheckout,
        verifyWebhook,
        verifyPayment
    });
}

module.exports = { createStripeTestEngine };