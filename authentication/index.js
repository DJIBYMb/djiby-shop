"use strict";

module.exports={

    config:require("./auth-config"),

    migrateAuth:require("./database/migrate-auth"),

    tokens:require("./crypto/tokens"),

    encryption:require("./crypto/encryption"),

    totp:require("./services/totp-service"),

    recovery:require("./services/recovery-codes"),

    mail:require("./mail/mail-service")

};