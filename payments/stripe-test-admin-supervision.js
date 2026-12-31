"use strict";

const {
    createRequireAdmin
} = require("../authentication/middleware/require-admin");

const {
    createStripeTestWallet
} = require("./stripe-test-wallet");

const {
    createStripeTestFinancialService
} = require("./stripe-test-policy");

function createAdminSupervision(db) {

    const wallet = createStripeTestWallet(db);

    const finance = createStripeTestFinancialService(db);

    function summary() {

        return db.transaction(()=>{

            const currencies = ["EUR","XOF"];

            const result = [];

            const anomalies = [];

            for (const currency of currencies) {

                const totals = {

                    currency,

                    confirmedPayments:0,

                    paymentCount:0,

                    merchandise:0,

                    commissions:0,

                    sellerNet:0,

                    shipping:0,

                    upcoming:0,

                    pendingRelease:0,

                    available:0,

                    blocked:0,

                    refundReserved:0,

                    unclassified:0,

                    withdrawable:0
                };

                const sessions = db.prepare(`
                    SELECT order_id,amount
                    FROM sunushop_stripe_test_sessions
                    WHERE environment='test'
                    AND status='paid'
                    AND currency=?
                    ORDER BY order_id
                `).all(currency);

                const sellers = new Set();

                for (const session of sessions) {

                    try {

                        const order = wallet.validateOrder(
                            session.order_id
                        );

                        totals.confirmedPayments += session.amount;

                        totals.paymentCount++;

                        totals.merchandise += order.subtotal;

                        totals.commissions += order.commissions;

                        totals.sellerNet += order.sellerNet;

                        totals.shipping += order.shippingFee;

                        for (const item of order.items) {

                            sellers.add(item.sellerId);
                        }

                    } catch(error) {

                        anomalies.push({

                            orderId:session.order_id,

                            currency,

                            code:"ORDER_REVIEW_REQUIRED"
                        });
                    }
                }

                for (const sellerId of sellers) {

                    try {

                        const balance = finance.balance(
                            sellerId,currency
                        );

                        for (const key of [

                            "upcoming",

                            "pendingRelease",

                            "available",

                            "blocked",

                            "refundReserved"

                        ]) {

                            if (
                                !Number.isSafeInteger(balance[key]) ||
                                balance[key] < 0
                            ) {

                                throw new Error(
                                    "INVALID_BALANCE"
                                );
                            }
                        }

                        for (const key of [

                            "upcoming",

                            "pendingRelease",

                            "available",

                            "blocked",

                            "refundReserved"

                        ]) {

                            totals[key] += balance[key];
                        }

                    } catch(error) {

                        anomalies.push({

                            sellerId,

                            currency,

                            code:"SELLER_REVIEW_REQUIRED"
                        });
                    }
                }

                totals.unclassified = totals.sellerNet -

                    totals.upcoming -

                    totals.pendingRelease -

                    totals.available -

                    totals.blocked -

                    totals.refundReserved;

                if (totals.unclassified !== 0) {

                    anomalies.push({

                        currency,

                        code:"BALANCE_RECONCILIATION_REQUIRED"
                    });
                }

                if (
                    totals.confirmedPayments !==
                    totals.merchandise + totals.shipping
                ) {

                    anomalies.push({

                        currency,

                        code:"PAYMENT_TOTAL_MISMATCH"
                    });
                }

                if (
                    totals.merchandise !==
                    totals.commissions + totals.sellerNet
                ) {

                    anomalies.push({

                        currency,

                        code:"ALLOCATION_TOTAL_MISMATCH"
                    });
                }

                result.push(totals);
            }

            return {

                currencies:result,

                anomalies,

                testMode:true,

                realFundsAvailable:false,

                withdrawalsEnabled:false,

                automaticRefundsEnabled:false
            };

        })();
    }

    function transactions(before) {

        const cursor = Number.isSafeInteger(before) &&
            before > 0
                ? before
                : Number.MAX_SAFE_INTEGER;

        return {

            items:db.prepare(`
                SELECT
                    id,
                    order_id,
                    currency,
                    amount,
                    status,
                    created_at,
                    paid_at
                FROM sunushop_stripe_test_sessions
                WHERE environment='test'
                AND id < ?
                ORDER BY id DESC
                LIMIT 100
            `).all(cursor),

            testMode:true,

            realFundsAvailable:false
        };
    }

    return Object.freeze({
        summary,
        transactions
    });
}

function installAdminSupervision(app,db) {

    const requireAdmin = createRequireAdmin(db);

    const service = createAdminSupervision(db);

    function respond(action) {

        return (req,res)=>{

            res.setHeader("Cache-Control","no-store");

            try {

                return res.json(action(req));

            } catch(error) {

                return res.status(409).json({

                    error:"FINANCIAL_REVIEW_REQUIRED",

                    testMode:true
                });
            }
        };
    }

    app.get(
        "/api/v3/admin/stripe-test/summary",

        requireAdmin("orders.read"),

        respond(()=>service.summary())
    );

    app.get(
        "/api/v3/admin/stripe-test/transactions",

        requireAdmin("orders.read"),

        respond(req=>service.transactions(
            Number(req.query.before)
        ))
    );
}

module.exports = {

    createAdminSupervision,

    installAdminSupervision
};