
"use strict";

const config = require("./stripe-config");

function createPaymentService(db) {

    function fail(error) {
        return {error};
    }

    function recordOrder(orderId) {

        if (!Number.isSafeInteger(orderId) || orderId < 1) {
            return fail("INVALID_ORDER");
        }

        return db.transaction(() => {

            const existing = db.prepare(`
                SELECT * FROM marketplace_payment_transactions
                WHERE order_id=?
            `).get(orderId);

            if (existing) {
                return {
                    transactionId:existing.id,
                    existing:true,
                    simulated:true
                };
            }

            const order = db.prepare(
                "SELECT * FROM marketplace_orders WHERE id=?"
            ).get(orderId);

            if (!order) return fail("NOT_FOUND");

            if (order.status !== "simulated") {
                return fail("INVALID_ORDER_STATUS");
            }

            if (!config.supportedCurrencies.includes(order.currency)) {
                return fail("INVALID_CURRENCY");
            }

            const items = db.prepare(`
                SELECT * FROM marketplace_order_items
                WHERE order_id=?
            `).all(orderId);

            if (!items.length) return fail("EMPTY_ORDER");

            let subtotal = 0;

            for (const item of items) {

                const gross = item.unit_price * item.quantity;

                if (!Number.isSafeInteger(gross) || gross<=0 ||
                    !Number.isSafeInteger(item.commission) ||
                    item.commission<0 ||
                    item.commission>gross) {
                    return fail("INVALID_ALLOCATION");
                }

                subtotal += gross;
            }

            const shipping = order.shipping_fee || 0;

            if (!Number.isSafeInteger(subtotal) ||
                !Number.isSafeInteger(shipping) ||
                shipping<0 ||
                !Number.isSafeInteger(order.total) ||
                subtotal+shipping !== order.total) {
                return fail("INVALID_TOTAL");
            }

            const transaction = db.prepare(`
                INSERT INTO marketplace_payment_transactions(
                    order_id,currency,amount,
                    status,idempotency_key
                ) VALUES (?,?,?,'simulation_recorded',?)
            `).run(
                orderId,
                order.currency,
                order.total,
                "stripe-simulation-order-"+orderId
            );

            const transactionId =
                Number(transaction.lastInsertRowid);

            const insertAllocation = db.prepare(`
                INSERT INTO marketplace_payment_allocations(
                    transaction_id,order_item_id,seller_id,
                    gross,commission,seller_net
                ) VALUES (?,?,?,?,?,?)
            `);

            const insertLedger = db.prepare(`
                INSERT INTO marketplace_financial_ledger(
                    seller_id,currency,entry_type,amount,
                    reference_type,reference_id
                ) VALUES (?,?,'sale_pending',?,'order_item',?)
            `);

            for (const item of items) {

                const gross = item.unit_price * item.quantity;
                const net = gross-item.commission;

                insertAllocation.run(
                    transactionId,item.id,item.seller_id,
                    gross,item.commission,net
                );

                if (net>0) {
                    insertLedger.run(
                        item.seller_id,order.currency,net,item.id
                    );
                }
            }

            return {
                transactionId,
                amount:order.total,
                shippingFee:shipping,
                currency:order.currency,
                simulated:true
            };

        }).immediate();
    }

    function sellerTransactions(sellerId) {

        return db.prepare(`
            SELECT
                a.id,
                a.order_item_id,
                a.gross,
                a.commission,
                a.seller_net,
                t.currency,
                t.status,
                t.created_at
            FROM marketplace_payment_allocations a
            JOIN marketplace_payment_transactions t
                ON t.id=a.transaction_id
            WHERE a.seller_id=?
            ORDER BY a.id DESC LIMIT 200
        `).all(sellerId);
    }

    function summary() {

        const rows = db.prepare(`
            SELECT
                t.currency,
                COUNT(a.id) AS items,
                COALESCE(SUM(a.gross),0) AS gross,
                COALESCE(SUM(a.commission),0) AS commission,
                COALESCE(SUM(a.seller_net),0) AS seller_net
            FROM marketplace_payment_allocations a
            JOIN marketplace_payment_transactions t
                ON t.id=a.transaction_id
            WHERE t.status='simulation_recorded'
            GROUP BY t.currency
        `).all();

        return {
            provider:"stripe",
            mode:"simulation",
            allocations:rows,
            realPaymentsEnabled:false
        };
    }

    function listTransactions(before) {

        const cursor = Number.isSafeInteger(before) && before>0
            ? before : Number.MAX_SAFE_INTEGER;

        return db.prepare(`
            SELECT id,order_id,currency,amount,status,created_at
            FROM marketplace_payment_transactions
            WHERE id<?
            ORDER BY id DESC LIMIT 100
        `).all(cursor);
    }

    return {
        recordOrder,
        sellerTransactions,
        summary,
        listTransactions
    };
}

module.exports = {createPaymentService};
