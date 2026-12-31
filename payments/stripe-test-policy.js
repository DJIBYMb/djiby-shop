"use strict";

const {
    createStripeTestSettlement
} = require("./stripe-test-settlement");

const {
    createStripeTestWallet
} = require("./stripe-test-wallet");

function createStripeTestPolicy(db) {

    const required = {

        marketplace_orders:[
            "id","user_id"
        ],

        marketplace_order_items:[
            "id","order_id","seller_id","fulfillment"
        ],

        marketplace_shipments:[
            "id","order_id","seller_id","status"
        ],

        marketplace_shipment_items:[
            "shipment_id","order_item_id"
        ],

        marketplace_claims:[
            "id","order_item_id","status","updated_at"
        ],

        marketplace_claim_reopenings:[
            "claim_id"
        ]
    };

    for (const [table,columns] of Object.entries(required)) {

        const actual = db.prepare(
            "PRAGMA table_info(" + table + ")"
        ).all().map(row=>row.name);

        for (const column of columns) {

            if (!actual.includes(column)) {

                throw new Error(
                    "SCHEMA_REQUIRED:" +
                    table + "." + column
                );
            }
        }
    }

    const shipmentQuery = db.prepare(`
        SELECT

            sh.id,
            sh.order_id,
            sh.seller_id,
            sh.status

        FROM marketplace_shipment_items si

        JOIN marketplace_shipments sh
          ON sh.id=si.shipment_id

        WHERE si.order_item_id=?
    `);

    const claimsQuery = db.prepare(`
        SELECT

            c.id,
            c.status,
            c.updated_at,

            EXISTS (

                SELECT 1

                FROM marketplace_claim_reopenings r

                WHERE r.claim_id=c.id

            ) AS reopened

        FROM marketplace_claims c

        WHERE c.order_item_id=?
    `);

    function deliveryConfirmed(item) {

        if (item.fulfillment !== "delivered") {
            return false;
        }

        const shipments =
            shipmentQuery.all(item.itemId);

        if (shipments.length !== 1) {
            return false;
        }

        const shipment = shipments[0];

        return (

            shipment.order_id === item.orderId &&

            shipment.seller_id === item.sellerId &&

            shipment.status === "delivered"
        );
    }

    function hasFinancialHold(item) {

        const now = Math.floor(Date.now()/1000);

        const claims = claimsQuery.all(item.itemId);

        for (const claim of claims) {

            switch (claim.status) {

                case "pending":
                case "seller_replied":
                case "escalated":
                case "approved":

                    return true;

                case "rejected":

                    if (

                        !Number.isSafeInteger(
                            claim.updated_at
                        ) ||

                        claim.updated_at <= 0 ||

                        claim.updated_at > now ||

                        claim.reopened ||

                        claim.updated_at >= now-604800

                    ) {

                        return true;
                    }

                    break;

                default:

                    return true;
            }
        }

        return false;
    }

    return Object.freeze({

        deliveryConfirmed,
        hasFinancialHold
    });
}

function createStripeTestFinancialService(db) {

    const policy = createStripeTestPolicy(db);

    const wallet = createStripeTestWallet(db);

    const settlement =
        createStripeTestSettlement(db,policy);

    function positive(value) {

        return Number.isSafeInteger(value)
            && value > 0;
    }

    const activeSeller = db.prepare(`
        SELECT id

        FROM marketplace_sellers

        WHERE id=?
          AND status='approved'
    `);

    function requireSeller(sellerId) {

        if (

            !positive(sellerId) ||

            !activeSeller.get(sellerId)

        ) {

            throw new Error(
                "SELLER_ACCESS_DENIED"
            );
        }
    }

    const reconcileTransaction = db.transaction(
        (sellerId,currency)=>{

        requireSeller(sellerId);

        const original = wallet.balance(
            sellerId,currency
        );

        if (original.excludedOrders !== 0) {

            throw new Error(
                "WALLET_REVIEW_REQUIRED"
            );
        }

        let released = 0;
        let existing = 0;
        let skipped = 0;

        const items = wallet.history(
            sellerId,currency
        );

        for (const item of items) {

            if (

                !policy.deliveryConfirmed(item) ||

                policy.hasFinancialHold(item) ||

                item.net === 0

            ) {

                skipped++;

                continue;
            }

            try {

                const result =
                    settlement.release(item.itemId);

                if (result.existing) {

                    existing++;

                } else {

                    released++;
                }

            } catch(error) {

                if (
                    error.message ===
                    "REFUND_RESERVATION_ACTIVE"
                ) {

                    skipped++;

                    continue;
                }

                throw error;
            }
        }

        return {

            sellerId,
            currency,
            released,
            existing,
            skipped,

            balance:settlement.balance(
                sellerId,currency
            ),

            testMode:true,

            withdrawalsEnabled:false
        };
    });

    function reconcileSeller(sellerId,currency) {

        return reconcileTransaction.immediate(
            sellerId,currency
        );
    }

    function balance(sellerId,currency) {

        requireSeller(sellerId);

        return settlement.balance(
            sellerId,currency
        );
    }

    return Object.freeze({

        balance,
        reconcileSeller
    });
}

module.exports = {

    createStripeTestPolicy,

    createStripeTestFinancialService
};