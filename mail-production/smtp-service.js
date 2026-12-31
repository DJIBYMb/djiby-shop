
"use strict";

const {createRequire} = require("module");
const path = require("path");

const authRequire = createRequire(
    path.resolve(__dirname,"../authentication/package.json")
);

const nodemailer = authRequire("nodemailer");

const {loadSmtpConfig} = require("./smtp-config");
const templates = require("./templates");

function createSmtpMailer(env=process.env) {

    const config = loadSmtpConfig(env);

    if (!config.enabled) {
        throw new Error("SMTP non active");
    }

    const transport = nodemailer.createTransport({
        host:config.host,
        port:config.port,
        secure:config.secure,
        requireTLS:!config.secure,
        auth:{
            user:config.user,
            pass:config.password
        },
        tls:{
            minVersion:"TLSv1.2",
            rejectUnauthorized:true
        },
        connectionTimeout:15000,
        greetingTimeout:15000,
        socketTimeout:30000,
        logger:false,
        debug:false,
        disableFileAccess:true,
        disableUrlAccess:true
    });

    async function send(email,message) {

        if (typeof email !== "string" ||
            email.length>254 ||
            !/^[^@\s,<>]+@[^@\s,<>]+\.[^@\s,<>]+$/.test(email)) {
            throw new Error("Adresse destinataire invalide");
        }

        try {

            const result = await transport.sendMail({
                from:{
                    name:"Djibyshop",
                    address:config.from
                },
                to:email,
                subject:message.subject,
                text:message.text,
                html:message.html
            });

            if (!result.accepted || result.accepted.length!==1) {
                throw new Error("SMTP rejected");
            }

            return {
                accepted:true,
                simulated:false
            };

        } catch(error) {

            throw new Error("Envoi SMTP impossible");
        }
    }

    return {

        mode:"smtp",

        async verifyConnection() {
            try {
                await transport.verify();
                return {connected:true};
            } catch(error) {
                throw new Error("Connexion SMTP impossible");
            }
        },

        sendVerification(email,token) {
            return send(email,templates.verification(token));
        },

        sendPasswordReset(email,token) {
            return send(email,templates.passwordReset(token));
        },

        sendWelcome(email,name) {
            return send(email,templates.welcome(name));
        },

        sendSellerApproved(email,name) {
            return send(email,templates.sellerApproved(name));
        },

        sendOrderConfirmation(email,orderId) {
            return send(email,templates.orderConfirmation(orderId));
        },

        sendShipmentUpdate(email,shipmentId,status) {
            return send(email,templates.shipmentUpdate(shipmentId,status));
        }
    };
}

module.exports = {createSmtpMailer};
