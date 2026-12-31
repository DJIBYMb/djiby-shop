"use strict";

const helmet = require("helmet");

module.exports = function installHttpSecurity(app) {

    app.disable("x-powered-by");

    app.use(helmet({

        contentSecurityPolicy: {
            directives: {
                defaultSrc: ["'self'"],
                scriptSrc: ["'self'"],
                styleSrc: ["'self'"],
                imgSrc: ["'self'", "data:", "blob:"],
                connectSrc: ["'self'"],
                objectSrc: ["'none'"],
                frameAncestors: ["'none'"],
                baseUri: ["'self'"],
                formAction: ["'self'"],
                upgradeInsecureRequests: null
            }
        },

        strictTransportSecurity: false,

        referrerPolicy: {
            policy: "no-referrer"
        },

        crossOriginResourcePolicy: {
            policy: "same-origin"
        }

    }));

    app.use((req,res,next)=>{

        res.setHeader(
            "Permissions-Policy",
            "camera=(), microphone=(), geolocation=()"
        );

        if(req.path.startsWith("/api/")){
            res.setHeader("Cache-Control","no-store");
        }

        next();

    });

};