"use strict";

const crypto=require("node:crypto");

function generateToken(){

    return crypto.randomBytes(32).toString("hex");

}

function hashToken(token){

    if(typeof token!=="string" ||
       !/^[a-f0-9]{64}$/.test(token)){

        throw new Error("Jeton invalide");

    }

    return crypto.createHash("sha256")
        .update(token)
        .digest("hex");

}

function safeEqual(a,b){

    if(typeof a!=="string" ||
       typeof b!=="string"){

        return false;

    }

    const left=Buffer.from(a);
    const right=Buffer.from(b);

    if(left.length!==right.length)
        return false;

    return crypto.timingSafeEqual(left,right);

}

module.exports={

    generateToken,

    hashToken,

    safeEqual

};