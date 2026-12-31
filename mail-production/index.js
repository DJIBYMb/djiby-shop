
"use strict";

const {loadSmtpConfig} = require("./smtp-config");
const {createSmtpMailer} = require("./smtp-service");

function selectProductionMailer(env=process.env) {

    const config = loadSmtpConfig(env);

    if (!config.enabled) {
        return undefined;
    }

    return createSmtpMailer(env);
}

module.exports = {selectProductionMailer};
