"use strict";

const {
    migrateStripeTest
} = require("./migrate-stripe-test");

function createStripeTestFinance(db, engine) {

    if (!engine || typeof engine.verifyPayment !== "function") {
        throw new Error("STRIPE_ENGINE_REQUIRED");
    }

    migrateStripeTest(db);

    function getOrder(orderId) {

        if (!Number.isSafeInteger(orderId) || orderId < 1) {
            throw new Error("INVALID_ORDER");
        }

        const order = db.prepare(`
            SELECT * FROM marketplace_orders
            WHERE id=?
        `).get(orderId);

        if (!order) {
            throw new Error("ORDER_NOT_FOUND");
        }

        return order;
    }

    function getFinancialSnapshot(orderId) {

        const order = getOrder(orderId);

        const items = db.prepare(`
            SELECT *
            FROM marketplace_order_items
            WHERE order_id=?
            ORDER BY id
        `).all(orderId);

        if (!items.length) {
            throw new Error("EMPTY_ORDER");
        }

        if (!["EUR","XOF"].includes(order.currency)) {
            throw new Error("INVALID_CURRENCY");
        }

        let subtotal = 0;
        let commissions = 0;
        let sellerNet = 0;

        const allocations = [];

        for (const item of items) {

            const gross = item.quantity * item.unit_price;

            if (
                !Number.isSafeInteger(item.quantity) ||
                item.quantity < 1 ||
                !Number.isSafeInteger(item.unit_price) ||
                item.unit_price < 1 ||
                !Number.isSafeInteger(gross) ||
                gross <= 0 ||
                !Number.isSafeInteger(item.commission) ||
                item.commission < 0 ||
                item.commission > gross
            ) {
                throw new Error("INVALID_ORDER_ITEM");
            }

            const net = gross - item.commission;

            subtotal += gross;
            commissions += item.commission;
            sellerNet += net;

            allocations.push({
                itemId: item.id,
                sellerId: item.seller_id,
                gross,
                commission: item.commission,
                net
            });
        }

        const shipping = order.shipping_fee;

        if (
            !Number.isSafeInteger(shipping) ||
            shipping < 0 ||
            !Number.isSafeInteger(subtotal) ||
            !Number.isSafeInteger(commissions) ||
            !Number.isSafeInteger(sellerNet) ||
            !Number.isSafeInteger(order.total) ||
            subtotal + shipping !== order.total ||
            commissions + sellerNet !== subtotal
        ) {
            throw new Error("FINANCIAL_TOTAL_MISMATCH");
        }

        return {
            order,
            allocations,
            subtotal,
            commissions,
            sellerNet,
            shipping
        };
    }

    function registerSession(userId, orderId, sessionId) {

        return db.transaction(() => {

            const snapshot = getFinancialSnapshot(orderId);
            const order = snapshot.order;

            if (order.user_id !== userId) {
                throw new Error("ORDER_ACCESS_DENIED");
            }

            if (
                typeof sessionId !== "string" ||
                !sessionId.startsWith("cs_test_")
            ) {
                throw new Error("TEST_SESSION_REQUIRED");
            }

            const simulated = db.prepare(`
                SELECT id
                FROM marketplace_payment_transactions
                WHERE order_id=?
            `).get(orderId);

            if (simulated) {
                throw new Error("SIMULATED_PAYMENT_EXISTS");
            }

            const previous = db.prepare(`
                SELECT *
                FROM sunushop_stripe_test_sessions
                WHERE order_id=?
            `).get(orderId);

            if (previous) {

                if (
                    previous.session_id !== sessionId ||
                    previous.amount !== order.total ||
                    previous.currency !== order.currency
                ) {
                    throw new Error("SESSION_CONFLICT");
                }

                return {
                    id: previous.id,
                    existing: true,
                    testMode: true
                };
            }

            const result = db.prepare(`
                INSERT INTO sunushop_stripe_test_sessions
                (order_id,session_id,currency,amount)
                VALUES (?,?,?,?)
            `).run(
                orderId,
                sessionId,
                order.currency,
                order.total
            );

            return {
                id: Number(result.lastInsertRowid),
                existing: false,
                testMode: true
            };

        }).immediate();
    }

    async function confirmPayment(sessionId) {

        const registered = db.prepare(`
            SELECT *
            FROM sunushop_stripe_test_sessions
            WHERE session_id=?
        `).get(sessionId);

        if (!registered) {
            throw new Error("SESSION_NOT_REGISTERED");
        }

        const initial = getFinancialSnapshot(
            registered.order_id
        );

        const verified = await engine.verifyPayment(
            sessionId,
            initial.order
        );

        if (
            verified.verified !== true ||
            verified.testMode !== true ||
            verified.sessionId !== sessionId ||
            verified.orderId !== registered.order_id ||
            verified.amount !== registered.amount ||
            verified.currency !== registered.currency ||
            typeof verified.paymentId !== "string" ||
            !verified.paymentId.startsWith("pi_")
        ) {
            throw new Error("PAYMENT_NOT_VERIFIED");
        }

        return db.transaction(() => {

            const snapshot = getFinancialSnapshot(
                registered.order_id
            );

            const current = db.prepare(`
                SELECT *
                FROM sunushop_stripe_test_sessions
                WHERE session_id=?
            `).get(sessionId);

            if (
                !current ||
                current.amount !== verified.amount ||
                current.currency !== verified.currency ||
                snapshot.order.total !== verified.amount ||
                snapshot.order.currency !== verified.currency ||
                JSON.stringify(snapshot.allocations) !==
                    JSON.stringify(initial.allocations)
            ) {
                throw new Error("PAYMENT_DATA_CHANGED");
            }

            const simulated = db.prepare(`
                SELECT id
                FROM marketplace_payment_transactions
                WHERE order_id=?
            `).get(current.order_id);

            if (simulated) {
                throw new Error("SIMULATED_PAYMENT_EXISTS");
            }

            if (current.status === "paid") {

                if (current.payment_id !== verified.paymentId) {
                    throw new Error("PAYMENT_ID_CONFLICT");
                }

                const saved = db.prepare(`
                    SELECT
                        order_item_id AS itemId,
                        seller_id AS sellerId,
                        gross,
                        commission,
                        seller_net AS net,
                        currency
                    FROM sunushop_stripe_test_allocations
                    WHERE session_id=?
                    ORDER BY order_item_id
                `).all(current.id);

                const expected = snapshot.allocations.map(a => ({
                    ...a,
                    currency: current.currency
                }));

                if (
                    JSON.stringify(saved) !==
                    JSON.stringify(expected)
                ) {
                    throw new Error("ALLOCATION_MISMATCH");
                }

                return {
                    existing: true,
                    testMode: true,
                    orderId: current.order_id
                };
            }

            if (current.status !== "pending") {
                throw new Error("INVALID_SESSION_STATUS");
            }

            const insert = db.prepare(`
                INSERT INTO sunushop_stripe_test_allocations
                (
                    session_id,order_item_id,seller_id,
                    currency,gross,commission,seller_net
                )
                VALUES (?,?,?,?,?,?,?)
            `);

            for (const item of snapshot.allocations) {

                insert.run(
                    current.id,
                    item.itemId,
                    item.sellerId,
                    current.currency,
                    item.gross,
                    item.commission,
                    item.net
                );
            }

            const update = db.prepare(`
                UPDATE sunushop_stripe_test_sessions
                SET status='paid',
                    payment_id=?,
                    paid_at=unixepoch()
                WHERE id=? AND status='pending'
            `).run(
                verified.paymentId,
                current.id
            );

            if (update.changes !== 1) {
                throw new Error("PAYMENT_UPDATE_FAILED");
            }

            return {
                orderId: current.order_id,
                amount: current.amount,
                currency: current.currency,
                commissions: snapshot.commissions,
                sellerNet: snapshot.sellerNet,
                shippingFee: snapshot.shipping,
                allocations: snapshot.allocations.length,
                existing: false,
                testMode: true,
                realFundsAvailable: false
            };

        }).immediate();
    }

    function sellerUpcoming(sellerId, currency) {

        if (
            !Number.isSafeInteger(sellerId) ||
            sellerId < 1 ||
            !["EUR","XOF"].includes(currency)
        ) {
            throw new Error("INVALID_SELLER_OR_CURRENCY");
        }

        const result = db.prepare(`
            SELECT COALESCE(SUM(a.seller_net),0) AS upcoming
            FROM sunushop_stripe_test_allocations a
            JOIN sunushop_stripe_test_sessions s
                ON s.id=a.session_id
            JOIN marketplace_order_items i
                ON i.id=a.order_item_id
            WHERE a.seller_id=?
                AND a.currency=?
                AND s.status='paid'
                AND s.environment='test'
                AND i.order_id=s.order_id
                AND i.seller_id=a.seller_id
                AND a.currency=s.currency
                AND a.gross=i.quantity*i.unit_price
                AND a.commission=i.commission
                AND i.fulfillment IN (
                    'pending','preparing','shipped'
                )
                AND NOT EXISTS (
                    SELECT 1
                    FROM marketplace_payment_transactions p
                    WHERE p.order_id=s.order_id
                )
        `).get(sellerId,currency);

        return {
            sellerId,
            currency,
            upcoming: result.upcoming,
            available: 0,
            withdrawable: 0,
            testMode: true
        };
    }

    return Object.freeze({
        getFinancialSnapshot,
        registerSession,
        confirmPayment,
        sellerUpcoming
    });
}

module.exports = { createStripeTestFinance };