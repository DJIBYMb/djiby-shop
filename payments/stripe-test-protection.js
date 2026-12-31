"use strict";

function installStripeTestProtection(db) {

    db.transaction(() => {

        db.exec(`
            CREATE TRIGGER IF NOT EXISTS
                sunushop_prevent_simulation_after_stripe

            BEFORE INSERT ON marketplace_payment_transactions

            WHEN EXISTS (
                SELECT 1
                FROM sunushop_stripe_test_sessions
                WHERE order_id=NEW.order_id
            )

            BEGIN
                SELECT RAISE(
                    ABORT,
                    'STRIPE_TEST_SESSION_EXISTS'
                );
            END;

            CREATE TRIGGER IF NOT EXISTS
                sunushop_prevent_stripe_after_simulation

            BEFORE INSERT ON sunushop_stripe_test_sessions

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

            CREATE TRIGGER IF NOT EXISTS
                sunushop_prevent_simulation_update_conflict

            BEFORE UPDATE OF order_id
            ON marketplace_payment_transactions

            WHEN EXISTS (
                SELECT 1
                FROM sunushop_stripe_test_sessions
                WHERE order_id=NEW.order_id
            )

            BEGIN
                SELECT RAISE(
                    ABORT,
                    'STRIPE_TEST_SESSION_EXISTS'
                );
            END;

            CREATE TRIGGER IF NOT EXISTS
                sunushop_stripe_session_immutable_order

            BEFORE UPDATE OF order_id,session_id
            ON sunushop_stripe_test_sessions

            WHEN NEW.order_id<>OLD.order_id
                OR NEW.session_id<>OLD.session_id

            BEGIN
                SELECT RAISE(
                    ABORT,
                    'STRIPE_SESSION_IDENTITY_IMMUTABLE'
                );
            END;
        `);

    }).immediate();
}

module.exports = { installStripeTestProtection };