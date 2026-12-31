"use strict";

const express = require("express");

const {
    createStripeCheckoutReservation
} = require("./stripe-checkout-reservation");

const {
    createStripeTestEngine
} = require("./stripe-test-engine");

const {
    createStripeTestFinance
} = require("./stripe-test-finance");

const {
    installStripeTestProtection
} = require("./stripe-test-protection");

function createStripeTestRoutes(ctx) {

    const {
        db,
        auth,
        approvedSeller,
        secretKey,
        webhookSecret
    } = ctx;

    const engine = createStripeTestEngine(
        secretKey,
        webhookSecret
    );

    const finance = createStripeTestFinance(
        db,
        engine
    );

    installStripeTestProtection(db);

    const reservations =
        createStripeCheckoutReservation(db);

    const router = express.Router();

    const inProgress = new Set();

    router.use((req,res,next) => {
        res.setHeader("Cache-Control","no-store");
        next();
    });

    function parseId(value) {

        if (!/^[1-9]\d*$/.test(String(value))) {
            return null;
        }

        const id = Number(value);

        return Number.isSafeInteger(id)
            ? id
            : null;
    }

    function getOwnedOrder(userId,orderId) {

        return db.prepare(`
            SELECT *
            FROM marketplace_orders
            WHERE id=? AND user_id=?
        `).get(orderId,userId);
    }

    function getSession(orderId) {

        return db.prepare(`
            SELECT *
            FROM sunushop_stripe_test_sessions
            WHERE order_id=?
        `).get(orderId);
    }

    function simulatedPaymentExists(orderId) {

        return !!db.prepare(`
            SELECT id
            FROM marketplace_payment_transactions
            WHERE order_id=?
        `).get(orderId);
    }

    router.get("/status",(req,res) => {

        res.json({
            provider:"stripe",
            environment:"test",
            testMode:true,
            checkoutEnabled:true,
            realPaymentsEnabled:false,
            withdrawalsEnabled:false,
            webhookConfigured:
                typeof webhookSecret === "string" &&
                webhookSecret.startsWith("whsec_")
        });
    });

    router.post(
        "/checkout/:orderId",
        auth,
        async (req,res) => {

            const orderId = parseId(
                req.params.orderId
            );

            if (!orderId) {

                return res.status(400).json({
                    error:"INVALID_ORDER"
                });
            }

            const order = getOwnedOrder(
                req.user.id,
                orderId
            );

            if (!order) {

                return res.status(404).json({
                    error:"ORDER_NOT_FOUND"
                });
            }

            if (simulatedPaymentExists(orderId)) {

                return res.status(409).json({
                    error:"SIMULATED_PAYMENT_EXISTS"
                });
            }

            const existing = getSession(orderId);

            if (existing?.status === "paid") {

                return res.status(409).json({
                    error:"ORDER_ALREADY_PAID"
                });
            }

            if (existing) {

                try {

                    const recovered =
                        await engine.recoverCheckout(
                            existing.session_id,
                            order
                        );

                    if (recovered.status !== "open") {

                        return res.status(409).json({
                            error:"CHECKOUT_NOT_OPEN",
                            status:recovered.status,
                            paymentStatus:recovered.paymentStatus,
                            testMode:true
                        });
                    }

                    return res.json({
                        orderId,
                        checkoutUrl:recovered.url,
                        existing:true,
                        testMode:true,
                        realPayment:false
                    });

                } catch {

                    return res.status(503).json({
                        error:"CHECKOUT_RECOVERY_FAILED"
                    });
                }
            }

            if (inProgress.has(orderId)) {

                return res.status(409).json({
                    error:"CHECKOUT_IN_PROGRESS"
                });
            }

            inProgress.add(orderId);

            let reservation = null;

            try {

                finance.getFinancialSnapshot(orderId);

                reservation = reservations.reserve(
                    req.user.id,
                    orderId
                );

                if (
                    reservation.status !== "reserved" ||
                    reservation.existing
                ) {
                    return res.status(409).json({
                        error:"RESERVATION_REQUIRES_RECONCILIATION",
                        testMode:true
                    });
                }

                const checkout =
                    await engine.createCheckout({

                        orderId,
                        reservationId:reservation.reservation_id,
                        amount:reservation.amount,
                        currency:reservation.currency,

                        successUrl:
                            "http://127.0.0.1:3300/client/" +
                            "?stripe=success&order=" +
                            orderId,

                        cancelUrl:
                            "http://127.0.0.1:3300/client/" +
                            "?stripe=cancelled&order=" +
                            orderId
                    });

                finance.registerSession(
                    req.user.id,
                    orderId,
                    checkout.sessionId
                );

                reservations.register(
                    orderId,
                    reservation.reservation_id,
                    checkout.sessionId
                );

                return res.status(201).json({
                    orderId,
                    checkoutUrl:checkout.url,
                    testMode:true,
                    realPayment:false
                });

            } catch (error) {

                if (reservation) {
                    reservations.markForReview(
                        orderId,
                        reservation.reservation_id
                    );
                }

                return res.status(503).json({
                    error:"CHECKOUT_CREATION_FAILED",
                    reconciliationRequired:!!reservation
                });

            } finally {

                inProgress.delete(orderId);
            }
        }
    );

    router.get(
        "/orders/:orderId",
        auth,
        (req,res) => {

            const orderId = parseId(
                req.params.orderId
            );

            if (!orderId) {

                return res.status(400).json({
                    error:"INVALID_ORDER"
                });
            }

            const order = getOwnedOrder(
                req.user.id,
                orderId
            );

            if (!order) {

                return res.status(404).json({
                    error:"ORDER_NOT_FOUND"
                });
            }

            const session = getSession(orderId);

            return res.json({
                orderId,
                amount:order.total,
                currency:order.currency,
                paymentStatus:
                    session?.status || "not_started",
                testMode:true
            });
        }
    );

    router.post(
        "/orders/:orderId/verify",
        auth,
        async (req,res) => {

            const orderId = parseId(
                req.params.orderId
            );

            if (!orderId) {

                return res.status(400).json({
                    error:"INVALID_ORDER"
                });
            }

            const order = getOwnedOrder(
                req.user.id,
                orderId
            );

            if (!order) {

                return res.status(404).json({
                    error:"ORDER_NOT_FOUND"
                });
            }

            const session = getSession(orderId);

            if (!session) {

                return res.status(409).json({
                    error:"SESSION_NOT_REGISTERED"
                });
            }

            try {

                const result =
                    await finance.confirmPayment(
                        session.session_id
                    );

                return res.json({
                    ...result,
                    paymentStatus:"paid",
                    testMode:true
                });

            } catch (error) {

                return res.status(409).json({
                    error:"PAYMENT_NOT_CONFIRMED"
                });
            }
        }
    );

    router.get(
        "/seller/balance",
        auth,
        approvedSeller,
        (req,res) => {

            return res.json({
                balances:[
                    finance.sellerUpcoming(
                        req.seller.id,"EUR"
                    ),
                    finance.sellerUpcoming(
                        req.seller.id,"XOF"
                    )
                ],
                testMode:true,
                withdrawalsEnabled:false
            });
        }
    );

    async function webhook(req,res) {

        let event;

        try {

            event = engine.verifyWebhook(
                req.body,
                req.headers["stripe-signature"]
            );

        } catch (error) {

            return res.status(400).json({
                error:"INVALID_WEBHOOK_SIGNATURE"
            });
        }

        if (
            event.type !==
            "checkout.session.completed"
        ) {

            return res.json({
                received:true,
                ignored:true
            });
        }

        const session = event.data?.object;

        if (
            session?.livemode !== false ||
            session?.metadata?.application !== "sunushop" ||
            session?.metadata?.environment !== "test"
        ) {

            return res.json({
                received:true,
                ignored:true
            });
        }

        const registered = db.prepare(`
            SELECT *
            FROM sunushop_stripe_test_sessions
            WHERE session_id=?
        `).get(session.id);

        if (!registered) {

            return res.status(503).json({
                error:"SESSION_NOT_REGISTERED"
            });
        }

        try {

            db.prepare(`
                INSERT INTO sunushop_stripe_test_events
                (event_id,event_type)
                VALUES (?,?)
                ON CONFLICT(event_id) DO NOTHING
            `).run(event.id,event.type);

            const previous = db.prepare(`
                SELECT status,event_type
                FROM sunushop_stripe_test_events
                WHERE event_id=?
            `).get(event.id);

            if (previous.event_type !== event.type) {

                return res.status(409).json({
                    error:"EVENT_CONFLICT"
                });
            }

            if (previous.status === "processed") {

                return res.json({
                    received:true,
                    existing:true
                });
            }

            await finance.confirmPayment(session.id);

            db.prepare(`
                UPDATE sunushop_stripe_test_events
                SET status='processed',
                    processed_at=unixepoch()
                WHERE event_id=?
            `).run(event.id);

            return res.json({
                received:true,
                processed:true,
                testMode:true
            });

        } catch (error) {

            db.prepare(`
                UPDATE sunushop_stripe_test_events
                SET status='failed'
                WHERE event_id=?
                AND status<>'processed'
            `).run(event.id);

            return res.status(503).json({
                error:"WEBHOOK_PROCESSING_FAILED"
            });
        }
    }

    /* SUNUSHOP_STRIPE_FINANCIAL_34GHIC */

    router.use(
        require("./stripe-test-financial-routes")
            .createStripeTestFinancialRoutes(ctx)
    );

    return Object.freeze({
        router,
        webhook,
        finance
    });
}

module.exports = {
    createStripeTestRoutes
};