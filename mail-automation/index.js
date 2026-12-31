"use strict";

const { migrateMail } = require("./migrate-mail");
const { createQueueService } = require("./queue-service");

function installMailAutomation(db) {

    migrateMail(db);

    const queue = createQueueService(db);

    if (
        process.env.MARKETPLACE_COMMERCIAL_EMAIL_ENABLED
            !== "true"
    ) {

        return {
            queue,
            enabled: false
        };
    }

    if (
        process.env.MARKETPLACE_SMTP_ENABLED
            !== "true"
    ) {

        throw new Error(
            "SMTP requis pour les emails commerciaux."
        );
    }

    const {
        createTransport
    } = require("./transport");

    const {
        createWorker
    } = require("./worker");

    const transport = createTransport();

    const worker = createWorker(
        queue,
        transport
    );

    return {
        queue,
        enabled: true,
        worker
    };
}

module.exports = { installMailAutomation };