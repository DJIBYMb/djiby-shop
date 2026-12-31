"use strict";

function createStripeTestWallet(db) {

    if (!db || typeof db.prepare !== "function") {
        throw new Error("DATABASE_REQUIRED");
    }

    const orderQuery = db.prepare(`
        SELECT
            o.id,
            o.currency,
            o.total,
            o.shipping_fee,
            s.id AS session_id,
            s.amount,
            s.currency AS session_currency,
            s.status AS payment_status,
            s.environment,
            s.payment_id,
            s.paid_at

        FROM marketplace_orders o

        JOIN sunushop_stripe_test_sessions s
          ON s.order_id = o.id

        WHERE o.id = ?
    `);

    const itemsQuery = db.prepare(`
        SELECT
            id,
            order_id,
            seller_id,
            quantity,
            unit_price,
            commission,
            fulfillment

        FROM marketplace_order_items

        WHERE order_id = ?

        ORDER BY id
    `);

    const allocationQuery = db.prepare(`
        SELECT
            order_item_id,
            seller_id,
            currency,
            gross,
            commission,
            seller_net AS net

        FROM sunushop_stripe_test_allocations

        WHERE session_id = ?

        ORDER BY order_item_id
    `);

    const simulationQuery = db.prepare(`
        SELECT COUNT(*) AS n

        FROM marketplace_payment_transactions

        WHERE order_id = ?
    `);

    const sellerOrders = db.prepare(`
        SELECT DISTINCT i.order_id

        FROM marketplace_order_items i

        JOIN sunushop_stripe_test_sessions s
          ON s.order_id = i.order_id

        WHERE i.seller_id = ?
          AND s.currency = ?
          AND s.status = 'paid'

        ORDER BY i.order_id
    `);

    function positive(value) {

        return Number.isSafeInteger(value)
            && value > 0;
    }

    function nonnegative(value) {

        return Number.isSafeInteger(value)
            && value >= 0;
    }

    function add(a,b) {

        const result = a + b;

        if (!nonnegative(result)) {
            throw new Error("INVALID_FINANCIAL_TOTAL");
        }

        return result;
    }

    function validateOrder(orderId) {

        if (!positive(orderId)) {
            throw new Error("INVALID_ORDER_ID");
        }

        const order = orderQuery.get(orderId);

        if (!order) {
            throw new Error("STRIPE_ORDER_NOT_FOUND");
        }

        if (
            order.environment !== "test" ||
            order.payment_status !== "paid" ||
            typeof order.payment_id !== "string" ||
            !order.payment_id.startsWith("pi_") ||
            !positive(order.paid_at)
        ) {
            throw new Error("PAYMENT_NOT_VERIFIED");
        }

        if (
            !["EUR","XOF"].includes(order.currency) ||
            order.currency !== order.session_currency ||
            !positive(order.total) ||
            order.total !== order.amount ||
            !nonnegative(order.shipping_fee)
        ) {
            throw new Error("INVALID_ORDER_FINANCE");
        }

        if (simulationQuery.get(orderId).n !== 0) {
            throw new Error("SIMULATION_CONFLICT");
        }

        const items = itemsQuery.all(orderId);

        const allocations =
            allocationQuery.all(order.session_id);

        if (
            items.length === 0 ||
            items.length !== allocations.length
        ) {
            throw new Error("INVALID_ALLOCATION_COUNT");
        }

        let subtotal = 0;
        let commissions = 0;
        let sellerNet = 0;

        const validated = [];

        for (let index=0;index<items.length;index++) {

            const item = items[index];

            const allocation = allocations[index];

            if (
                !positive(item.quantity) ||
                !positive(item.unit_price) ||
                !positive(item.seller_id)
            ) {
                throw new Error("INVALID_ORDER_ITEM");
            }

            const gross =
                item.quantity * item.unit_price;

            if (
                !positive(gross) ||
                !nonnegative(item.commission) ||
                item.commission > gross
            ) {
                throw new Error("INVALID_COMMISSION");
            }

            const net = gross - item.commission;

            if (
                allocation.order_item_id !== item.id ||
                allocation.seller_id !== item.seller_id ||
                allocation.currency !== order.currency ||
                allocation.gross !== gross ||
                allocation.commission !== item.commission ||
                allocation.net !== net
            ) {
                throw new Error("ALLOCATION_MISMATCH");
            }

            subtotal = add(subtotal,gross);

            commissions = add(
                commissions,item.commission
            );

            sellerNet = add(sellerNet,net);

            validated.push({

                itemId:item.id,
                orderId,
                sellerId:item.seller_id,
                currency:order.currency,
                gross,
                commission:item.commission,
                net,
                fulfillment:item.fulfillment

            });
        }

        if (
            add(subtotal,order.shipping_fee) !== order.total ||
            add(commissions,sellerNet) !== subtotal
        ) {
            throw new Error("FINANCIAL_TOTAL_MISMATCH");
        }

        return {

            orderId,
            currency:order.currency,
            subtotal,
            commissions,
            sellerNet,
            shippingFee:order.shipping_fee,
            items:validated,
            testMode:true
        };
    }

    function balance(sellerId,currency) {

        if (!positive(sellerId)) {
            throw new Error("INVALID_SELLER_ID");
        }

        if (!["EUR","XOF"].includes(currency)) {
            throw new Error("INVALID_CURRENCY");
        }

        const result = {

            sellerId,
            currency,

            gross:0,
            commissions:0,
            netSales:0,

            upcoming:0,
            deliveredPendingRelease:0,
            blocked:0,
            available:0,
            withdrawable:0,

            excludedOrders:0,

            testMode:true,
            realFundsAvailable:false,
            withdrawalsEnabled:false
        };

        const orders = sellerOrders.all(
            sellerId,currency
        );

        for (const row of orders) {

            let snapshot;

            try {

                snapshot = validateOrder(row.order_id);

            } catch(error) {

                result.excludedOrders++;

                continue;
            }

            for (const item of snapshot.items) {

                if (item.sellerId !== sellerId) {
                    continue;
                }

                result.gross = add(
                    result.gross,item.gross
                );

                result.commissions = add(
                    result.commissions,item.commission
                );

                result.netSales = add(
                    result.netSales,item.net
                );

                switch (item.fulfillment) {

                    case "pending":
                    case "preparing":
                    case "shipped":

                        result.upcoming = add(
                            result.upcoming,item.net
                        );

                        break;

                    case "delivered":

                        result.deliveredPendingRelease = add(
                            result.deliveredPendingRelease,
                            item.net
                        );

                        break;

                    default:

                        result.blocked = add(
                            result.blocked,item.net
                        );
                }
            }
        }

        const classified = add(
            add(
                result.upcoming,
                result.deliveredPendingRelease
            ),
            result.blocked
        );

        if (classified !== result.netSales) {
            throw new Error("WALLET_TOTAL_MISMATCH");
        }

        return Object.freeze(result);
    }

    function history(sellerId,currency) {

        if (!positive(sellerId)) {
            throw new Error("INVALID_SELLER_ID");
        }

        if (!["EUR","XOF"].includes(currency)) {
            throw new Error("INVALID_CURRENCY");
        }

        const result = [];

        for (const row of sellerOrders.all(
            sellerId,currency
        )) {

            let snapshot;

            try {

                snapshot = validateOrder(row.order_id);

            } catch(error) {

                continue;
            }

            for (const item of snapshot.items) {

                if (item.sellerId !== sellerId) {
                    continue;
                }

                result.push({

                    ...item,

                    state:
                        item.fulfillment === "delivered"
                        ? "pending_release"
                        : ["pending","preparing","shipped"]
                            .includes(item.fulfillment)
                            ? "upcoming"
                            : "blocked",

                    testMode:true,

                    withdrawable:false
                });
            }
        }

        return result;
    }

    return Object.freeze({

        validateOrder,
        balance,
        history
    });
}

module.exports = {
    createStripeTestWallet
};