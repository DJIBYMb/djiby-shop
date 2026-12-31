"use strict";

function migrateMail(db) {

    db.transaction(() => {

        db.exec(`
            CREATE TABLE IF NOT EXISTS marketplace_email_queue (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                event_key TEXT NOT NULL UNIQUE,
                user_id INTEGER NOT NULL,
                event_type TEXT NOT NULL,
                reference_id INTEGER NOT NULL,
                status TEXT NOT NULL DEFAULT 'pending'
                    CHECK(status IN (
                        'pending',
                        'processing',
                        'sent',
                        'failed',
                        'cancelled'
                    )),
                attempts INTEGER NOT NULL DEFAULT 0,
                next_attempt_at INTEGER NOT NULL DEFAULT 0,
                lease_until INTEGER,
                lease_token TEXT,
                last_error TEXT,
                created_at INTEGER NOT NULL DEFAULT (
                    CAST(strftime('%s','now') AS INTEGER)
                ),
                sent_at INTEGER
            );

            CREATE INDEX IF NOT EXISTS
                marketplace_email_queue_pending_idx
            ON marketplace_email_queue(
                status,
                next_attempt_at,
                id
            );

            CREATE TABLE IF NOT EXISTS
                marketplace_email_daily_usage (
                    day TEXT PRIMARY KEY,
                    attempts INTEGER NOT NULL DEFAULT 0
                );
        `);

        db.exec(`
            CREATE TRIGGER IF NOT EXISTS
                marketplace_mail_user_verified
            AFTER UPDATE OF email_verified
            ON marketplace_users

            WHEN OLD.email_verified = 0
                AND NEW.email_verified = 1

            BEGIN

                INSERT OR IGNORE INTO marketplace_email_queue
                (
                    event_key,
                    user_id,
                    event_type,
                    reference_id
                )
                VALUES (
                    'welcome:' || NEW.id,
                    NEW.id,
                    'welcome',
                    NEW.id
                );

            END;


            CREATE TRIGGER IF NOT EXISTS
                marketplace_mail_seller_approved
            AFTER UPDATE OF status
            ON marketplace_sellers

            WHEN NEW.status = 'approved'
                AND OLD.status <> 'approved'

            BEGIN

                INSERT OR IGNORE INTO marketplace_email_queue
                (
                    event_key,
                    user_id,
                    event_type,
                    reference_id
                )
                VALUES (
                    'seller-approved:' || NEW.id,
                    NEW.user_id,
                    'seller_approved',
                    NEW.id
                );

            END;


            CREATE TRIGGER IF NOT EXISTS
                marketplace_mail_order_created
            AFTER INSERT ON marketplace_orders

            BEGIN

                INSERT OR IGNORE INTO marketplace_email_queue
                (
                    event_key,
                    user_id,
                    event_type,
                    reference_id
                )
                VALUES (
                    'order:' || NEW.id,
                    NEW.user_id,
                    'order_created',
                    NEW.id
                );

            END;


            CREATE TRIGGER IF NOT EXISTS
                marketplace_mail_seller_order
            AFTER INSERT ON marketplace_order_items

            BEGIN

                INSERT OR IGNORE INTO marketplace_email_queue
                (
                    event_key,
                    user_id,
                    event_type,
                    reference_id
                )
                SELECT
                    'seller-order:' ||
                        NEW.order_id || ':' || NEW.seller_id,
                    s.user_id,
                    'seller_order',
                    NEW.order_id
                FROM marketplace_sellers s
                WHERE s.id = NEW.seller_id;

            END;


            CREATE TRIGGER IF NOT EXISTS
                marketplace_mail_shipment_update
            AFTER UPDATE OF status
            ON marketplace_shipments

            WHEN NEW.status <> OLD.status
                AND NEW.status IN ('shipped','delivered')

            BEGIN

                INSERT OR IGNORE INTO marketplace_email_queue
                (
                    event_key,
                    user_id,
                    event_type,
                    reference_id
                )
                SELECT
                    'shipment:' ||
                        NEW.id || ':' || NEW.status,
                    o.user_id,
                    CASE
                        WHEN NEW.status = 'shipped'
                        THEN 'shipment_shipped'
                        ELSE 'shipment_delivered'
                    END,
                    NEW.id
                FROM marketplace_orders o
                WHERE o.id = NEW.order_id;

                INSERT OR IGNORE INTO marketplace_email_queue
                (
                    event_key,
                    user_id,
                    event_type,
                    reference_id
                )
                SELECT
                    'seller-delivery:' || NEW.id,
                    s.user_id,
                    'seller_delivery',
                    NEW.id
                FROM marketplace_sellers s
                WHERE s.id = NEW.seller_id
                    AND NEW.status = 'delivered';

            END;


            CREATE TRIGGER IF NOT EXISTS
                marketplace_mail_claim_created
            AFTER INSERT ON marketplace_claims

            BEGIN

                INSERT OR IGNORE INTO marketplace_email_queue
                (
                    event_key,
                    user_id,
                    event_type,
                    reference_id
                )
                SELECT
                    'claim-created:' || NEW.id,
                    s.user_id,
                    'claim_created',
                    NEW.id
                FROM marketplace_sellers s
                WHERE s.id = NEW.seller_id;

            END;


            CREATE TRIGGER IF NOT EXISTS
                marketplace_mail_claim_decision
            AFTER UPDATE OF status
            ON marketplace_claims

            WHEN NEW.status <> OLD.status
                AND NEW.status IN ('approved','rejected')

            BEGIN

                INSERT OR IGNORE INTO marketplace_email_queue
                (
                    event_key,
                    user_id,
                    event_type,
                    reference_id
                )
                VALUES (
                    'claim-buyer:' ||
                        NEW.id || ':' || NEW.status,
                    NEW.buyer_id,
                    'claim_decision',
                    NEW.id
                );

                INSERT OR IGNORE INTO marketplace_email_queue
                (
                    event_key,
                    user_id,
                    event_type,
                    reference_id
                )
                SELECT
                    'claim-seller:' ||
                        NEW.id || ':' || NEW.status,
                    s.user_id,
                    'claim_decision',
                    NEW.id
                FROM marketplace_sellers s
                WHERE s.id = NEW.seller_id;

            END;
        `);

    }).immediate();
}

module.exports = { migrateMail };