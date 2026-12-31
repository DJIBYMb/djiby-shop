"use strict";

const {
    createStripeTestWallet
} = require("./stripe-test-wallet");

function createStripeTestSettlement(db,policy) {

    if (
        !policy ||
        typeof policy.deliveryConfirmed !== "function" ||
        typeof policy.hasFinancialHold !== "function"
    ) {
        throw new Error("FINANCIAL_POLICY_REQUIRED");
    }

    const wallet = createStripeTestWallet(db);

    db.exec(`
        CREATE TABLE IF NOT EXISTS sunushop_stripe_test_releases (

            order_item_id INTEGER PRIMARY KEY
                REFERENCES marketplace_order_items(id),

            order_id INTEGER NOT NULL
                REFERENCES marketplace_orders(id),

            seller_id INTEGER NOT NULL
                REFERENCES marketplace_sellers(id),

            currency TEXT NOT NULL
                CHECK(currency IN ('EUR','XOF')),

            amount INTEGER NOT NULL
                CHECK(typeof(amount)='integer' AND amount > 0),

            environment TEXT NOT NULL DEFAULT 'test'
                CHECK(environment='test'),

            created_at INTEGER NOT NULL DEFAULT(unixepoch())
        );

        CREATE TABLE IF NOT EXISTS sunushop_stripe_test_refunds (

            id INTEGER PRIMARY KEY,

            refund_id TEXT NOT NULL UNIQUE,

            order_item_id INTEGER NOT NULL
                REFERENCES marketplace_order_items(id),

            seller_id INTEGER NOT NULL
                REFERENCES marketplace_sellers(id),

            currency TEXT NOT NULL
                CHECK(currency IN ('EUR','XOF')),

            amount INTEGER NOT NULL
                CHECK(typeof(amount)='integer' AND amount > 0),

            status TEXT NOT NULL
                CHECK(status IN (
                    'reserved',
                    'cancelled'
                )),

            environment TEXT NOT NULL DEFAULT 'test'
                CHECK(environment='test'),

            created_at INTEGER NOT NULL DEFAULT(unixepoch())
        );

        CREATE INDEX IF NOT EXISTS
            sunushop_stripe_releases_seller_idx

        ON sunushop_stripe_test_releases(
            seller_id,currency
        );

        CREATE INDEX IF NOT EXISTS
            sunushop_stripe_refunds_item_idx

        ON sunushop_stripe_test_refunds(
            order_item_id,status
        );

        CREATE TRIGGER IF NOT EXISTS
            sunushop_stripe_release_no_update

        BEFORE UPDATE ON sunushop_stripe_test_releases

        BEGIN

            SELECT RAISE(
                ABORT,
                'RELEASE_IMMUTABLE'
            );

        END;

        CREATE TRIGGER IF NOT EXISTS
            sunushop_stripe_release_no_delete

        BEFORE DELETE ON sunushop_stripe_test_releases

        BEGIN

            SELECT RAISE(
                ABORT,
                'RELEASE_IMMUTABLE'
            );

        END;

        CREATE TRIGGER IF NOT EXISTS
            sunushop_stripe_refund_identity_immutable

        BEFORE UPDATE ON sunushop_stripe_test_refunds

        WHEN

            NEW.refund_id IS NOT OLD.refund_id OR
            NEW.order_item_id IS NOT OLD.order_item_id OR
            NEW.seller_id IS NOT OLD.seller_id OR
            NEW.currency IS NOT OLD.currency OR
            NEW.amount IS NOT OLD.amount OR
            NEW.environment IS NOT OLD.environment OR
            NEW.created_at IS NOT OLD.created_at OR
            NEW.id IS NOT OLD.id OR

            NOT (
                OLD.status='reserved'
                AND NEW.status='cancelled'
            )

        BEGIN

            SELECT RAISE(
                ABORT,
                'REFUND_IDENTITY_IMMUTABLE'
            );

        END;

        CREATE TRIGGER IF NOT EXISTS
            sunushop_stripe_refund_no_delete

        BEFORE DELETE ON sunushop_stripe_test_refunds

        BEGIN

            SELECT RAISE(
                ABORT,
                'REFUND_IMMUTABLE'
            );

        END;
    `);

    function positive(value) {

        return Number.isSafeInteger(value)
            && value > 0;
    }

    function add(a,b) {

        const total = a + b;

        if (
            !Number.isSafeInteger(total) ||
            total < 0
        ) {
            throw new Error("INVALID_FINANCIAL_TOTAL");
        }

        return total;
    }

    function getItem(itemId) {

        if (!positive(itemId)) {
            throw new Error("INVALID_ITEM_ID");
        }

        const row = db.prepare(`
            SELECT order_id

            FROM marketplace_order_items

            WHERE id=?
        `).get(itemId);

        if (!row) {
            throw new Error("ITEM_NOT_FOUND");
        }

        const order =
            wallet.validateOrder(row.order_id);

        const item = order.items.find(
            value => value.itemId === itemId
        );

        if (!item) {
            throw new Error("ITEM_NOT_FOUND");
        }

        return item;
    }

    function deliveryConfirmed(item) {

        return item.fulfillment === "delivered"
            && policy.deliveryConfirmed(item) === true;
    }

    function held(item) {

        const result = policy.hasFinancialHold(item);

        if (typeof result !== "boolean") {
            throw new Error("INVALID_HOLD_POLICY");
        }

        return result;
    }

    function refundReserved(item) {

        const rows = db.prepare(`
            SELECT seller_id,currency,amount

            FROM sunushop_stripe_test_refunds

            WHERE order_item_id=?
              AND status='reserved'
        `).all(item.itemId);

        let total = 0;

        for (const row of rows) {

            if (
                row.seller_id !== item.sellerId ||
                row.currency !== item.currency ||
                !positive(row.amount)
            ) {
                throw new Error("INVALID_REFUND_RECORD");
            }

            total = add(total,row.amount);
        }

        if (total > item.net) {
            throw new Error("REFUND_LIMIT_EXCEEDED");
        }

        return total;
    }

    function getRelease(item) {

        const row = db.prepare(`
            SELECT *

            FROM sunushop_stripe_test_releases

            WHERE order_item_id=?
        `).get(item.itemId);

        if (!row) {
            return null;
        }

        if (
            row.order_id !== item.orderId ||
            row.seller_id !== item.sellerId ||
            row.currency !== item.currency ||
            row.amount !== item.net ||
            row.environment !== "test"
        ) {
            throw new Error("INVALID_RELEASE_RECORD");
        }

        return row;
    }

    const releaseTransaction = db.transaction(itemId=>{

        const item = getItem(itemId);

        if (!deliveryConfirmed(item)) {
            throw new Error("DELIVERY_NOT_CONFIRMED");
        }

        if (held(item)) {
            throw new Error("FINANCIAL_HOLD_ACTIVE");
        }

        const reserved = refundReserved(item);

        if (reserved !== 0) {
            throw new Error("REFUND_RESERVATION_ACTIVE");
        }

        if (item.net === 0) {

            return {

                itemId,
                amount:0,
                existing:false,
                testMode:true
            };
        }

        const existing = getRelease(item);

        if (existing) {

            return {

                itemId,
                amount:existing.amount,
                existing:true,
                testMode:true
            };
        }

        db.prepare(`
            INSERT INTO sunushop_stripe_test_releases (

                order_item_id,
                order_id,
                seller_id,
                currency,
                amount

            ) VALUES (?,?,?,?,?)
        `).run(

            item.itemId,
            item.orderId,
            item.sellerId,
            item.currency,
            item.net
        );

        return {

            itemId,
            amount:item.net,
            existing:false,
            testMode:true
        };
    });

    function release(itemId) {

        return releaseTransaction.immediate(itemId);
    }

    const reserveTransaction = db.transaction(
        (itemId,refundId,amount)=>{

        if (
            typeof refundId !== "string" ||
            !/^test_refund_[A-Za-z0-9_-]{1,100}$/.test(
                refundId
            )
        ) {
            throw new Error("INVALID_REFUND_ID");
        }

        if (!positive(amount)) {
            throw new Error("INVALID_REFUND_AMOUNT");
        }

        const item = getItem(itemId);

        if (!held(item)) {
            throw new Error("REFUND_HOLD_REQUIRED");
        }

        const existing = db.prepare(`
            SELECT *

            FROM sunushop_stripe_test_refunds

            WHERE refund_id=?
        `).get(refundId);

        if (existing) {

            if (
                existing.order_item_id !== itemId ||
                existing.seller_id !== item.sellerId ||
                existing.currency !== item.currency ||
                existing.amount !== amount
            ) {
                throw new Error("REFUND_ID_CONFLICT");
            }

            return {

                refundId,
                amount,
                status:existing.status,
                existing:true,
                testMode:true
            };
        }

        const reserved = refundReserved(item);

        if (amount > item.net - reserved) {
            throw new Error("REFUND_LIMIT_EXCEEDED");
        }

        db.prepare(`
            INSERT INTO sunushop_stripe_test_refunds (

                refund_id,
                order_item_id,
                seller_id,
                currency,
                amount,
                status

            ) VALUES (?,?,?,?,?,'reserved')
        `).run(

            refundId,
            itemId,
            item.sellerId,
            item.currency,
            amount
        );

        return {

            refundId,
            amount,
            status:"reserved",
            existing:false,
            testMode:true
        };
    });

    function reserveRefund(itemId,refundId,amount) {

        return reserveTransaction.immediate(
            itemId,refundId,amount
        );
    }

    const cancelTransaction = db.transaction(refundId=>{

        const row = db.prepare(`
            SELECT *

            FROM sunushop_stripe_test_refunds

            WHERE refund_id=?
        `).get(refundId);

        if (!row) {
            throw new Error("REFUND_NOT_FOUND");
        }

        if (row.status === "cancelled") {

            return {

                existing:true,
                status:"cancelled",
                testMode:true
            };
        }

        db.prepare(`
            UPDATE sunushop_stripe_test_refunds

            SET status='cancelled'

            WHERE refund_id=?
              AND status='reserved'
        `).run(refundId);

        return {

            existing:false,
            status:"cancelled",
            testMode:true
        };
    });

    function cancelRefund(refundId) {

        return cancelTransaction.immediate(refundId);
    }

    function calculateBalance(sellerId,currency) {

        const original = wallet.balance(
            sellerId,currency
        );

        if (original.excludedOrders !== 0) {
            throw new Error("WALLET_REVIEW_REQUIRED");
        }

        const result = {

            sellerId,
            currency,

            netSales:original.netSales,

            upcoming:0,
            pendingRelease:0,
            available:0,
            blocked:0,
            refundReserved:0,
            withdrawable:0,

            testMode:true,
            realFundsAvailable:false,
            withdrawalsEnabled:false
        };

        for (const item of wallet.history(
            sellerId,currency
        )) {

            const reserved = refundReserved(item);

            const remaining = item.net - reserved;

            const releaseRecord = getRelease(item);

            result.refundReserved = add(
                result.refundReserved,reserved
            );

            if (held(item)) {

                result.blocked = add(
                    result.blocked,remaining
                );

            } else if (deliveryConfirmed(item)) {

                if (releaseRecord) {

                    result.available = add(
                        result.available,remaining
                    );

                } else {

                    result.pendingRelease = add(
                        result.pendingRelease,remaining
                    );
                }

            } else if (

                !releaseRecord &&

                [
                    "pending",
                    "preparing",
                    "shipped"
                ].includes(item.fulfillment)

            ) {

                result.upcoming = add(
                    result.upcoming,remaining
                );

            } else {

                result.blocked = add(
                    result.blocked,remaining
                );
            }
        }

        const classified = [

            result.upcoming,
            result.pendingRelease,
            result.available,
            result.blocked,
            result.refundReserved

        ].reduce(add,0);

        if (classified !== result.netSales) {
            throw new Error("SETTLEMENT_TOTAL_MISMATCH");
        }

        return Object.freeze(result);
    }

    const balanceTransaction =
        db.transaction(calculateBalance);

    function balance(sellerId,currency) {

        return balanceTransaction(
            sellerId,currency
        );
    }

    return Object.freeze({

        release,
        reserveRefund,
        cancelRefund,
        balance
    });
}

module.exports = {
    createStripeTestSettlement
};