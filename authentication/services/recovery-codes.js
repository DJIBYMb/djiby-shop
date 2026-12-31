"use strict";

const crypto=require("node:crypto");

const config=require("../auth-config");

function generateRecoveryCodes(){

    const codes=new Set();

    while(codes.size<config.recoveryCodeCount){

        const raw=crypto.randomBytes(16)
            .toString("hex")
            .toUpperCase();

        codes.add(raw.match(/.{4}/g).join("-"));

    }

    return [...codes];

}

function hashRecoveryCode(code){

    if(typeof code!=="string"){

        throw new Error("Code invalide");

    }

    const normalized=code
        .trim()
        .replace(/-/g,"")
        .toUpperCase();

    if(!/^[A-F0-9]{32}$/.test(normalized)){

        throw new Error("Code invalide");

    }

    return crypto.createHash("sha256")

        .update("djibyshop-recovery-v1:")

        .update(normalized)

        .digest("hex");

}

module.exports={

    generateRecoveryCodes,

    hashRecoveryCode

};