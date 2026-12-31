"use strict";

const crypto=require("node:crypto");

function validateSecrets(){

    const names=[
        "MARKETPLACE_AUTH_ENCRYPTION_KEY",
        "MARKETPLACE_ABUSE_HMAC_KEY"
    ];

    const keys=names.map(name=>{

        const value=process.env[name];

        if(typeof value!=="string" ||
           !/^[a-fA-F0-9]{64}$/.test(value)){

            throw new Error(
                "Secret absent ou invalide : "+name
            );

        }

        return Buffer.from(value,"hex");

    });

    if(crypto.timingSafeEqual(keys[0],keys[1])){

        throw new Error(
            "Les secrets doivent etre independants"
        );

    }

    for(const key of keys){

        if(new Set(key).size<8){

            throw new Error(
                "Secret manifestement faible"
            );

        }

    }

    return true;

}

module.exports={validateSecrets};