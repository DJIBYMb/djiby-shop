"use strict";

const {
    createStripeTestFinancialService
} = require("./stripe-test-policy");

const {
    createStripeTestWallet
} = require("./stripe-test-wallet");

function installDeliveryProtection(db) {

    const migrate = db.transaction(()=>{

        db.exec(`
            CREATE TRIGGER IF NOT EXISTS
            sunushop_test_shipment_payment_guard

            BEFORE UPDATE OF status
            ON marketplace_shipments

            WHEN NEW.status IN (
                'preparing',
                'shipped',
                'delivered'
            )

            AND NEW.status IS NOT OLD.status

            AND (

                EXISTS (
                    SELECT 1
                    FROM sunushop_stripe_checkout_reservations r
                    WHERE r.order_id=NEW.order_id
                )

                OR EXISTS (
                    SELECT 1
                    FROM sunushop_stripe_test_sessions s
                    WHERE s.order_id=NEW.order_id
                )
            )

            AND NOT EXISTS (

                SELECT 1

                FROM sunushop_stripe_test_sessions s

                JOIN marketplace_orders o
                    ON o.id=s.order_id

                WHERE s.order_id=NEW.order_id

                AND s.environment='test'

                AND s.status='paid'

                AND s.amount=o.total

                AND s.currency=o.currency

                AND s.paid_at>0

                AND substr(s.payment_id,1,3)='pi_'

                AND NOT EXISTS (

                    SELECT 1
                    FROM marketplace_payment_transactions t
                    WHERE t.order_id=o.id
                )
            )

            BEGIN

                SELECT RAISE(
                    ABORT,
                    'STRIPE_TEST_PAYMENT_REQUIRED'
                );

            END;


            CREATE TRIGGER IF NOT EXISTS
            sunushop_test_item_payment_guard

            BEFORE UPDATE OF fulfillment
            ON marketplace_order_items

            WHEN NEW.fulfillment IN (
                'preparing',
                'shipped',
                'delivered'
            )

            AND NEW.fulfillment IS NOT OLD.fulfillment

            AND (

                EXISTS (
                    SELECT 1
                    FROM sunushop_stripe_checkout_reservations r
                    WHERE r.order_id=NEW.order_id
                )

                OR EXISTS (
                    SELECT 1
                    FROM sunushop_stripe_test_sessions s
                    WHERE s.order_id=NEW.order_id
                )
            )

            AND NOT EXISTS (

                SELECT 1

                FROM sunushop_stripe_test_sessions s

                JOIN marketplace_orders o
                    ON o.id=s.order_id

                WHERE s.order_id=NEW.order_id

                AND s.environment='test'

                AND s.status='paid'

                AND s.amount=o.total

                AND s.currency=o.currency

                AND s.paid_at>0

                AND substr(s.payment_id,1,3)='pi_'

                AND NOT EXISTS (

                    SELECT 1
                    FROM marketplace_payment_transactions t
                    WHERE t.order_id=o.id
                )
            )

            BEGIN

                SELECT RAISE(
                    ABORT,
                    'STRIPE_TEST_PAYMENT_REQUIRED'
                );

            END;
        `);
    });

    migrate.immediate();

    return Object.freeze({
        installed:true,
        testMode:true
    });
}

function createDeliveryAutomation(db) {

    installDeliveryProtection(db);

    const wallet = createStripeTestWallet(db);

    const finance =
        createStripeTestFinancialService(db);

    const reconcile = db.transaction((orderId)=>{

        if (
            !Number.isSafeInteger(orderId) ||
            orderId<=0
        ) {
            throw new Error("INVALID_ORDER_ID");
        }

        const session = db.prepare(`
            SELECT order_id,currency,status

            FROM sunushop_stripe_test_sessions

            WHERE order_id=?

            AND environment='test'
        `).get(orderId);

        if (!session) {

            return {
                skipped:true,
                reason:"NOT_STRIPE_TEST_ORDER",
                testMode:true
            };
        }

        if (session.status!=="paid") {

            return {
                skipped:true,
                reason:"PAYMENT_NOT_CONFIRMED",
                testMode:true
            };
        }

        const validated =
            wallet.validateOrder(orderId);

        const sellers = [

            ...new Set(
                validated.items.map(
                    item=>item.sellerId
                )
            )
        ];

        const results=[];

        for (const sellerId of sellers) {

            const seller=db.prepare(`
                SELECT status
                FROM marketplace_sellers
                WHERE id=?
            `).get(sellerId);

            if (seller?.status!=="approved") {

                results.push({
                    sellerId,
                    skipped:true,
                    reason:"SELLER_NOT_APPROVED"
                });

                continue;
            }

            const result=finance.reconcileSeller(
                sellerId,
                session.currency
            );

            results.push({
                sellerId,
                result
            });
        }

        return {
            orderId,
            results,
            testMode:true,
            realFundsAvailable:false,
            withdrawalsEnabled:false
        };
    });

    return Object.freeze({

        reconcileOrder(orderId) {

            return reconcile.immediate(orderId);
        },

        testMode:true,

        withdrawalsEnabled:false
    });
}

module.exports={
    installDeliveryProtection,
    createDeliveryAutomation
};