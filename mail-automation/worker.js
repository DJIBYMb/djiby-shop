"use strict";

const { buildTemplate } = require("./templates");

function createWorker(queue, transport) {

    let busy = false;
    let stopped = false;

    async function tick() {

        if (busy || stopped) {
            return;
        }

        busy = true;

        try {

            const job = queue.claimNext();

            if (!job) {
                return;
            }

            try {

                const user = queue.getRecipient(job.user_id);

                if (!user) {

                    queue.finish(
                        job,
                        "cancelled",
                        "RECIPIENT_UNAVAILABLE"
                    );

                    return;
                }

                const template = buildTemplate(
                    job.event_type,
                    user,
                    job.reference_id
                );

                await transport.send(
                    user.email,
                    template
                );

                queue.finish(job, "sent");

            } catch {

                queue.fail(job);
            }

        } catch {

            console.error(
                "SUNUSHOP_MAIL_WORKER_ERROR"
            );

        } finally {

            busy = false;
        }
    }

    const timer = setInterval(tick, 15000);

    timer.unref();

    return {

        stop() {
            stopped = true;
            clearInterval(timer);
        }
    };
}

module.exports = { createWorker };