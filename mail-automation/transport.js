"use strict";

const path = require("node:path");
const { createRequire } = require("node:module");

const authRequire = createRequire(
    path.join(
        __dirname,
        "..",
        "authentication",
        "package.json"
    )
);

const nodemailer = authRequire("nodemailer");

const {
    loadSmtpConfig
} = require("../mail-production/smtp-config");

function createTransport() {

    const config = loadSmtpConfig();

    if (!config.enabled) {
        throw new Error("SMTP_DISABLED");
    }

    const transporter = nodemailer.createTransport({

        host: config.host,
        port: config.port,
        secure: config.secure,
        requireTLS: !config.secure,

        auth: {
            user: config.user,
            pass: config.password
        },

        tls: {
            minVersion: "TLSv1.2",
            rejectUnauthorized: true
        },

        connectionTimeout: 15000,
        greetingTimeout: 15000,
        socketTimeout: 30000,

        logger: false,
        debug: false,

        disableFileAccess: true,
        disableUrlAccess: true
    });

    async function send(email, template) {

        if (
            typeof email !== "string" ||
            email.length > 254 ||
            !/^[^@\s,;<>]+@[^@\s,;<>]+$/.test(email)
        ) {
            throw new Error("INVALID_RECIPIENT");
        }

        const result = await transporter.sendMail({

            from: {
                name: "SunuShop",
                address: config.from
            },

            to: {
                address: email,
                name: ""
            },

            subject: template.subject,
            text: template.text,
            html: template.html
        });

        if (
            result.accepted.length !== 1 ||
            result.rejected.length !== 0
        ) {
            throw new Error("SMTP_REJECTED");
        }

        return true;
    }

    return {
        send,
        close: () => transporter.close()
    };
}

module.exports = { createTransport };