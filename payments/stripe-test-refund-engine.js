"use strict";

const Stripe = require("stripe");

const crypto = require("node:crypto");

function positive(value) {

    return Number.isSafeInteger(value)
        && value > 0;
}

function nonNegative(value) {

    return Number.isSafeInteger(value)
        && value >= 0;
}

function calculateRefundAllocation({

    gross,
    commission,
    previousRefunded=0,
    amount

}) {

    if (

        !positive(gross) ||

        !nonNegative(commission) ||

        commission > gross ||

        !nonNegative(previousRefunded) ||

        previousRefunded > gross ||

        !positive(amount) ||

        amount > gross-previousRefunded

    ) {

        throw new Error(
            "INVALID_REFUND_ALLOCATION"
        );
    }

    function commissionShare(value) {

        return Number(

            BigInt(value) *
            BigInt(commission) /
            BigInt(gross)
        );
    }

    const cumulative =
        previousRefunded + amount;

    const platformRefund =

        commissionShare(cumulative) -

        commissionShare(previousRefunded);

    const sellerRefund =
        amount-platformRefund;

    return Object.freeze({

        customerRefund:amount,

        sellerRefund,

        platformRefund,

        cumulativeRefunded:cumulative,

        remainingRefundable:
            gross-cumulative,

        fullyRefunded:
            cumulative === gross,

        testMode:true
    });
}

function createStripeTestRefundEngine(
    secretKey,
    testClient=null
) {

    if (

        typeof secretKey !== "string" ||

        !/^sk_test_[A-Za-z0-9_]+$/.test(
            secretKey
        )

    ) {

        throw new Error(
            "STRIPE_TEST_KEY_REQUIRED"
        );
    }

    const stripe = testClient || new Stripe(
        secretKey,
        {

            maxNetworkRetries:2,

            timeout:20000
        }
    );

    function validateRequest(request) {

        if (

            !request ||

            !positive(request.orderId) ||

            !positive(request.amount) ||

            !positive(request.paidAmount) ||

            request.amount >
                request.paidAmount ||

            !["EUR","XOF"].includes(
                request.currency
            ) ||

            typeof request.paymentId !==
                "string" ||

            !/^pi_[A-Za-z0-9_]+$/.test(
                request.paymentId
            ) ||

            typeof request.operationId !==
                "string" ||

            !/^[a-f0-9-]{36}$/.test(
                request.operationId
            )

        ) {

            throw new Error(
                "INVALID_REFUND_REQUEST"
            );
        }
    }

    async function verifyPayment(request) {

        const payment =
            await stripe.paymentIntents.retrieve(
                request.paymentId
            );

        if (

            payment.id !== request.paymentId ||

            payment.livemode !== false ||

            payment.status !== "succeeded" ||

            payment.amount_received !==
                request.paidAmount ||

            payment.currency !==
                request.currency.toLowerCase() ||

            payment.metadata?.application !==
                "sunushop" ||

            payment.metadata?.environment !==
                "test" ||

            payment.metadata?.order_id !==
                String(request.orderId)

        ) {

            throw new Error(
                "REFUND_PAYMENT_NOT_VERIFIED"
            );
        }

        return payment;
    }

    function verifyRefundObject(
        refund,
        request
    ) {

        if (

            !refund ||

            typeof refund.id !== "string" ||

            !refund.id.startsWith("re_") ||

            refund.payment_intent !==
                request.paymentId ||

            refund.amount !== request.amount ||

            refund.currency !==
                request.currency.toLowerCase() ||

            refund.metadata?.application !==
                "sunushop" ||

            refund.metadata?.environment !==
                "test" ||

            refund.metadata?.order_id !==
                String(request.orderId) ||

            refund.metadata?.operation_id !==
                request.operationId ||

            ![
                "pending",
                "requires_action",
                "succeeded",
                "failed",
                "canceled"
            ].includes(refund.status)

        ) {

            throw new Error(
                "REFUND_VERIFICATION_FAILED"
            );
        }

        if (refund.livemode === true) {

            throw new Error(
                "LIVE_REFUND_FORBIDDEN"
            );
        }

        return Object.freeze({

            refundId:refund.id,

            operationId:request.operationId,

            orderId:request.orderId,

            paymentId:request.paymentId,

            amount:refund.amount,

            currency:request.currency,

            status:refund.status,

            confirmed:
                refund.status === "succeeded",

            testMode:true,

            realFundsTransferred:false
        });
    }

    async function createRefund(request) {

        validateRequest(request);

        await verifyPayment(request);

        const refund =
            await stripe.refunds.create({

                payment_intent:
                    request.paymentId,

                amount:request.amount,

                metadata:{

                    application:"sunushop",

                    environment:"test",

                    order_id:
                        String(request.orderId),

                    operation_id:
                        request.operationId
                }

            },{

                idempotencyKey:

                    "sunushop-test-refund-" +

                    request.operationId
            });

        return verifyRefundObject(
            refund,
            request
        );
    }

    async function verifyRefund(
        refundId,
        request
    ) {

        validateRequest(request);

        if (

            typeof refundId !== "string" ||

            !/^re_[A-Za-z0-9_]+$/.test(
                refundId
            )

        ) {

            throw new Error(
                "INVALID_REFUND_ID"
            );
        }

        await verifyPayment(request);

        const refund =
            await stripe.refunds.retrieve(
                refundId
            );

        if (refund.id !== refundId) {

            throw new Error(
                "REFUND_ID_MISMATCH"
            );
        }

        return verifyRefundObject(
            refund,
            request
        );
    }

    return Object.freeze({

        createRefund,

        verifyRefund
    });
}

function createRefundRegistry(db) {

    db.exec(`
        CREATE TABLE IF NOT EXISTS
        sunushop_stripe_test_refund_operations (

            operation_id TEXT PRIMARY KEY,

            order_id INTEGER NOT NULL
                REFERENCES marketplace_orders(id),

            order_item_id INTEGER NOT NULL
                REFERENCES marketplace_order_items(id),

            seller_id INTEGER NOT NULL
                REFERENCES marketplace_sellers(id),

            payment_id TEXT NOT NULL,

            refund_id TEXT UNIQUE,

            currency TEXT NOT NULL
                CHECK(currency IN ('EUR','XOF')),

            amount INTEGER NOT NULL
                CHECK(amount>0),

            seller_amount INTEGER NOT NULL
                CHECK(seller_amount>=0),

            platform_amount INTEGER NOT NULL
                CHECK(platform_amount>=0),

            status TEXT NOT NULL
                CHECK(status IN (
                    'reserved',
                    'pending',
                    'succeeded',
                    'review_required'
                )),

            environment TEXT NOT NULL DEFAULT 'test'
                CHECK(environment='test'),

            created_at INTEGER NOT NULL
                DEFAULT(unixepoch()),

            updated_at INTEGER NOT NULL
                DEFAULT(unixepoch()),

            CHECK(
                amount =
                seller_amount + platform_amount
            )
        );

        CREATE INDEX IF NOT EXISTS
        sunushop_refund_operations_item_idx

        ON sunushop_stripe_test_refund_operations(
            order_item_id,status
        );

        CREATE TRIGGER IF NOT EXISTS
        sunushop_refund_operation_no_delete

        BEFORE DELETE ON
            sunushop_stripe_test_refund_operations

        BEGIN

            SELECT RAISE(
                ABORT,
                'REFUND_OPERATION_IMMUTABLE'
            );

        END;

        CREATE TRIGGER IF NOT EXISTS
        sunushop_refund_operation_identity

        BEFORE UPDATE ON
            sunushop_stripe_test_refund_operations

        WHEN

            NEW.operation_id IS NOT OLD.operation_id OR

            NEW.order_id IS NOT OLD.order_id OR

            NEW.order_item_id IS NOT OLD.order_item_id OR

            NEW.seller_id IS NOT OLD.seller_id OR

            NEW.payment_id IS NOT OLD.payment_id OR

            NEW.currency IS NOT OLD.currency OR

            NEW.amount IS NOT OLD.amount OR

            NEW.seller_amount IS NOT OLD.seller_amount OR

            NEW.platform_amount IS NOT OLD.platform_amount OR

            NEW.environment IS NOT OLD.environment OR

            NEW.created_at IS NOT OLD.created_at OR

            (
                OLD.refund_id IS NOT NULL
                AND NEW.refund_id IS NOT OLD.refund_id
            ) OR

            (
                OLD.status='succeeded'
                AND NEW.status<>'succeeded'
            )

        BEGIN

            SELECT RAISE(
                ABORT,
                'REFUND_OPERATION_IMMUTABLE'
            );

        END;
    `);

    return Object.freeze({

        schemaReady:true,

        testMode:true,

        newOperationId() {

            return crypto.randomUUID();
        }
    });
}

module.exports = {

    calculateRefundAllocation,

    createStripeTestRefundEngine,

    createRefundRegistry
};