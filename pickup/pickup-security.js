
"use strict";

const crypto = require("node:crypto");

function generateCode(){

    return String(
        crypto.randomInt(0,1000000)
    ).padStart(6,"0");
}

function hashCode(code,salt,secret){

    if(typeof secret !== "string" ||
       Buffer.byteLength(secret) < 32){

        throw new Error("Secret de retrait insuffisant");
    }

    return crypto.createHmac("sha256",secret)
        .update(salt + ":" + code)
        .digest("hex");
}

function createCredential(secret){

    const code = generateCode();

    const salt = crypto.randomBytes(32)
        .toString("hex");

    return {
        code,
        salt,
        hash:hashCode(code,salt,secret)
    };
}

function verifyCode(code,salt,expected,secret){

    if(typeof code !== "string" ||
       !/^[0-9]{6}$/.test(code)){

        return false;
    }

    if(typeof expected !== "string" ||
       !/^[a-f0-9]{64}$/.test(expected)){

        return false;
    }

    const actual = hashCode(code,salt,secret);

    return crypto.timingSafeEqual(
        Buffer.from(actual,"hex"),
        Buffer.from(expected,"hex")
    );
}

module.exports = {
    generateCode,
    createCredential,
    verifyCode
};
