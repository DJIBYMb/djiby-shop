"use strict";

const crypto=require("node:crypto");

function getKey(){

    const value=process.env.MARKETPLACE_AUTH_ENCRYPTION_KEY;

    if(typeof value!=="string" ||
       !/^[a-fA-F0-9]{64}$/.test(value)){

        throw new Error(
            "Cle authentification absente ou invalide"
        );

    }

    return Buffer.from(value,"hex");

}

function encryptSecret(secret,context){

    if(typeof secret!=="string" ||
       !secret ||
       typeof context!=="string" ||
       !context){

        throw new Error("Donnee invalide");

    }

    const iv=crypto.randomBytes(12);

    const cipher=crypto.createCipheriv(
        "aes-256-gcm",getKey(),iv
    );

    cipher.setAAD(Buffer.from(context,"utf8"));

    const encrypted=Buffer.concat([

        cipher.update(secret,"utf8"),

        cipher.final()

    ]);

    return JSON.stringify({

        version:1,

        iv:iv.toString("hex"),

        tag:cipher.getAuthTag().toString("hex"),

        data:encrypted.toString("hex")

    });

}

function decryptSecret(payload,context){

    const parsed=JSON.parse(payload);

    if(parsed.version!==1 ||
       !/^[a-f0-9]{24}$/.test(parsed.iv) ||
       !/^[a-f0-9]{32}$/.test(parsed.tag) ||
       !/^(?:[a-f0-9]{2})+$/.test(parsed.data) ||
       typeof context!=="string" ||
       !context){

        throw new Error("Secret chiffre invalide");

    }

    const decipher=crypto.createDecipheriv(

        "aes-256-gcm",

        getKey(),

        Buffer.from(parsed.iv,"hex")

    );

    decipher.setAAD(Buffer.from(context,"utf8"));

    decipher.setAuthTag(
        Buffer.from(parsed.tag,"hex")
    );

    return Buffer.concat([

        decipher.update(
            Buffer.from(parsed.data,"hex")
        ),

        decipher.final()

    ]).toString("utf8");

}

module.exports={encryptSecret,decryptSecret};