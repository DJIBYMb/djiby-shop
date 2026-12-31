"use strict";

const { randomUUID } = require("node:crypto");

const MAX_ATTEMPTS = 5;
const DAILY_LIMIT = 250;

function createQueueService(db) {

    const now = () => Math.floor(Date.now() / 1000);

    const claimNext = db.transaction(() => {

        const time = now();
        const day = new Date().toISOString().slice(0, 10);

        db.prepare(`
            UPDATE marketplace_email_queue
            SET status = CASE
                    WHEN attempts >= 5 THEN 'failed'
                    ELSE 'pending'
                END,
                lease_token = NULL,
                lease_until = NULL
            WHERE status = 'processing'
                AND lease_until <= ?
        `).run(time);

        const usage = db.prepare(`
            SELECT attempts
            FROM marketplace_email_daily_usage
            WHERE day = ?
        `).get(day);

        if ((usage?.attempts || 0) >= DAILY_LIMIT) {
            return null;
        }

        const job = db.prepare(`
            SELECT *
            FROM marketplace_email_queue
            WHERE status = 'pending'
                AND attempts < ?
                AND next_attempt_at <= ?
            ORDER BY id
            LIMIT 1
        `).get(MAX_ATTEMPTS, time);

        if (!job) {
            return null;
        }

        const token = randomUUID();

        db.prepare(`
            UPDATE marketplace_email_queue
            SET status = 'processing',
                attempts = attempts + 1,
                lease_token = ?,
                lease_until = ?
            WHERE id = ?
        `).run(token, time + 300, job.id);

        db.prepare(`
            INSERT INTO marketplace_email_daily_usage
                (day, attempts)
            VALUES (?, 1)
            ON CONFLICT(day)
            DO UPDATE SET attempts = attempts + 1
        `).run(day);

        return {
            ...job,
            attempts: job.attempts + 1,
            lease_token: token
        };

    });

    function getRecipient(userId) {

        return db.prepare(`
            SELECT id, first_name, email
            FROM marketplace_users
            WHERE id = ?
                AND status = 'active'
                AND email_verified = 1
        `).get(userId);
    }

    function finish(job, status, error = null) {

        const time = now();

        const delay = Math.min(
            3600,
            60 * Math.pow(2, job.attempts - 1)
        );

        return db.prepare(`
            UPDATE marketplace_email_queue
            SET status = ?,
                next_attempt_at = ?,
                lease_until = NULL,
                lease_token = NULL,
                last_error = ?,
                sent_at = CASE
                    WHEN ? = 'sent' THEN ?
                    ELSE NULL
                END
            WHERE id = ?
                AND status = 'processing'
                AND lease_token = ?
        `).run(
            status,
            time + delay,
            error,
            status,
            time,
            job.id,
            job.lease_token
        );
    }

    function fail(job) {

        return finish(
            job,
            job.attempts >= MAX_ATTEMPTS
                ? "failed"
                : "pending",
            "SMTP_SEND_FAILED"
        );
    }

    function summary() {

        return db.prepare(`
            SELECT status, COUNT(*) AS total
            FROM marketplace_email_queue
            GROUP BY status
        `).all();
    }

    return {
        claimNext: () => claimNext.immediate(),
        getRecipient,
        finish,
        fail,
        summary
    };
}

module.exports = { createQueueService };