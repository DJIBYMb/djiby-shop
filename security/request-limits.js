"use strict";

const {rateLimit} = require("express-rate-limit");
const config = require("./security-config");
const {recordSecurityEvent} = require("./security-events");

function createLimiter(windowMs,max,failedOnly=false){

    return rateLimit({

        windowMs,
        limit:max,

        standardHeaders:"draft-7",
        legacyHeaders:false,

        skipSuccessfulRequests:failedOnly,

        handler:(req,res)=>{

            recordSecurityEvent("RATE_LIMIT",req);

            res.status(429).json({
                error:"Trop de requetes. Reessayez plus tard."
            });

        }

    });

}

module.exports = function installRequestLimits(app){

    app.use("/api",createLimiter(
        config.generalWindowMs,
        config.generalMax
    ));

    app.post("/api/login",createLimiter(
        config.loginWindowMs,
        config.loginMax,
        true
    ));

    app.post("/api/register",createLimiter(
        config.registerWindowMs,
        config.registerMax
    ));

    const adminLimiter=createLimiter(
        config.adminWindowMs,
        config.adminMax,
        true
    );

    app.use("/api/admin",adminLimiter);
    app.use("/api/v2/admin",adminLimiter);

    app.post("/api/v2/checkout",createLimiter(
        config.checkoutWindowMs,
        config.checkoutMax
    ));

    app.post("/api/v2/seller/withdrawals",createLimiter(
        config.withdrawalWindowMs,
        config.withdrawalMax
    ));

    app.post("/api/v2/products/:id/images",createLimiter(
        config.uploadWindowMs,
        config.uploadMax
    ));

};