"use strict";

const crypto = require("node:crypto");

function createStripeCheckoutReservation(db) {

    db.transaction(() => {

        db.exec(`
            CREATE TABLE IF NOT EXISTS
                sunushop_stripe_checkout_reservations (

                order_id INTEGER PRIMARY KEY
                    REFERENCES marketplace_orders(id),

                buyer_id INTEGER NOT NULL,

                reservation_id TEXT NOT NULL UNIQUE,

                amount INTEGER NOT NULL
                    CHECK(typeof(amount)='integer' AND amount>0),

                currency TEXT NOT NULL
                    CHECK(currency IN ('EUR','XOF')),

                status TEXT NOT NULL DEFAULT 'reserved'
                    CHECK(status IN (
                        'reserved',
                        'registered',
                        'review_required'
                    )),

                session_id TEXT UNIQUE,

                created_at INTEGER NOT NULL
                    DEFAULT (unixepoch()),

                updated_at INTEGER NOT NULL
                    DEFAULT (unixepoch())
            );

            CREATE TRIGGER IF NOT EXISTS
                sunushop_block_simulation_during_reservation

            BEFORE INSERT ON marketplace_payment_transactions

            WHEN EXISTS (
                SELECT 1
                FROM sunushop_stripe_checkout_reservations
                WHERE order_id=NEW.order_id
            )

            BEGIN
                SELECT RAISE(
                    ABORT,
                    'STRIPE_CHECKOUT_RESERVED'
                );
            END;

            CREATE TRIGGER IF NOT EXISTS
                sunushop_block_simulation_update_reservation

            BEFORE UPDATE OF order_id
            ON marketplace_payment_transactions

            WHEN EXISTS (
                SELECT 1
                FROM sunushop_stripe_checkout_reservations
                WHERE order_id=NEW.order_id
            )

            BEGIN
                SELECT RAISE(
                    ABORT,
                    'STRIPE_CHECKOUT_RESERVED'
                );
            END;

            CREATE TRIGGER IF NOT EXISTS
                sunushop_block_reservation_after_simulation

            BEFORE INSERT
            ON sunushop_stripe_checkout_reservations

            WHEN EXISTS (
                SELECT 1
                FROM marketplace_payment_transactions
                WHERE order_id=NEW.order_id
            )

            BEGIN
                SELECT RAISE(
                    ABORT,
                    'SIMULATED_PAYMENT_EXISTS'
                );
            END;
        `);

    }).immediate();

    function reserve(userId, orderId) {

        return db.transaction(() => {

            const order = db.prepare(`
                SELECT *
                FROM marketplace_orders
                WHERE id=? AND user_id=?
            `).get(orderId,userId);

            if (!order) {
                throw new Error("ORDER_NOT_FOUND");
            }

            if (
                !Number.isSafeInteger(order.total) ||
                order.total <= 0 ||
                !["EUR","XOF"].includes(order.currency)
            ) {
                throw new Error("INVALID_ORDER_TOTAL");
            }

            const simulated = db.prepare(`
                SELECT id
                FROM marketplace_payment_transactions
                WHERE order_id=?
            `).get(orderId);

            if (simulated) {
                throw new Error("SIMULATED_PAYMENT_EXISTS");
            }

            const existing = db.prepare(`
                SELECT *
                FROM sunushop_stripe_checkout_reservations
                WHERE order_id=?
            `).get(orderId);

            if (existing) {

                if (
                    existing.buyer_id !== userId ||
                    existing.amount !== order.total ||
                    existing.currency !== order.currency
                ) {
                    throw new Error("RESERVATION_CONFLICT");
                }

                return {
                    ...existing,
                    existing:true
                };
            }

            const reservationId = crypto.randomUUID();

            db.prepare(`
                INSERT INTO
                    sunushop_stripe_checkout_reservations
                (
                    order_id,buyer_id,reservation_id,
                    amount,currency
                )
                VALUES (?,?,?,?,?)
            `).run(
                orderId,
                userId,
                reservationId,
                order.total,
                order.currency
            );

            return {
                order_id:orderId,
                buyer_id:userId,
                reservation_id:reservationId,
                amount:order.total,
                currency:order.currency,
                status:"reserved",
                existing:false
            };

        }).immediate();
    }

    function register(orderId,reservationId,sessionId) {

        return db.transaction(() => {

            if (
                typeof sessionId !== "string" ||
                !sessionId.startsWith("cs_test_")
            ) {
                throw new Error("TEST_SESSION_REQUIRED");
            }

            const reservation = db.prepare(`
                SELECT *
                FROM sunushop_stripe_checkout_reservations
                WHERE order_id=? AND reservation_id=?
            `).get(orderId,reservationId);

            if (!reservation) {
                throw new Error("RESERVATION_NOT_FOUND");
            }

            const session = db.prepare(`
                SELECT *
                FROM sunushop_stripe_test_sessions
                WHERE order_id=? AND session_id=?
            `).get(orderId,sessionId);

            if (
                !session ||
                session.amount !== reservation.amount ||
                session.currency !== reservation.currency
            ) {
                throw new Error("SESSION_NOT_REGISTERED");
            }

            if (reservation.status === "registered") {

                if (reservation.session_id !== sessionId) {
                    throw new Error("SESSION_CONFLICT");
                }

                return {existing:true,testMode:true};
            }

            db.prepare(`
                UPDATE sunushop_stripe_checkout_reservations
                SET status='registered',
                    session_id=?,
                    updated_at=unixepoch()
                WHERE order_id=? AND reservation_id=?
            `).run(sessionId,orderId,reservationId);

            return {existing:false,testMode:true};

        }).immediate();
    }

    function markForReview(orderId,reservationId) {

        const result = db.prepare(`
            UPDATE sunushop_stripe_checkout_reservations
            SET status='review_required',
                updated_at=unixepoch()
            WHERE order_id=?
                AND reservation_id=?
                AND status='reserved'
        `).run(orderId,reservationId);

        return {
            changed:result.changes === 1,
            testMode:true
        };
    }

    return Object.freeze({
        reserve,
        register,
        markForReview
    });
}

module.exports = {
    createStripeCheckoutReservation
};