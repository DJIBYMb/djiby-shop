
"use strict";

function loadSmtpConfig(env=process.env) {

    const enabled = env.MARKETPLACE_SMTP_ENABLED === "true";

    if (!enabled) {
        return {enabled:false,mode:"simulation"};
    }

    const host = String(env.MARKETPLACE_SMTP_HOST || "").trim();
    const port = Number(env.MARKETPLACE_SMTP_PORT || 587);
    const user = String(env.MARKETPLACE_SMTP_USER || "").trim();
    const password = env.MARKETPLACE_SMTP_PASSWORD || "";
    const from = String(env.MARKETPLACE_SMTP_FROM || "").trim();

    const emailPattern = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

    if (!host || !user || !password ||
        !emailPattern.test(from)) {
        throw new Error("Configuration SMTP incomplete");
    }

    if (![465,587].includes(port)) {
        throw new Error("Port SMTP non autorise");
    }

    return {
        enabled:true,
        mode:"smtp",
        host,
        port,
        secure:port===465,
        user,
        password,
        from
    };
}

module.exports = {loadSmtpConfig};
