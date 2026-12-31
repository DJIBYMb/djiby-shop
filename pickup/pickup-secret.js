
"use strict";

const fs = require("node:fs");
const path = require("node:path");

module.exports = function loadPickupSecret(){

    if(process.env.NODE_ENV==="production"){

        const secret=process.env.SUNUSHOP_PICKUP_SECRET;

        if(typeof secret!=="string" ||
           !/^[a-f0-9]{64}$/.test(secret) ||
           new Set(Buffer.from(secret,"hex")).size<8){

            throw new Error(
                "SUNUSHOP_PICKUP_SECRET_INVALID"
            );
        }

        return secret;
    }


    const file = path.join(
        __dirname,
        "..",
        "secrets",
        "pickup-local.json"
    );

    const config = JSON.parse(
        fs.readFileSync(file,"utf8")
    );

    if(typeof config.secret !== "string" ||
       !/^[a-f0-9]{64}$/.test(config.secret)){

        throw new Error("Secret de retrait invalide");
    }

    return config.secret;
};
