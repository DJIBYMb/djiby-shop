"use strict";

const config=require("../auth-config");

const qrcode=require("qrcode");

async function createEnrollment(email){

    const otp=await import("otplib");

    const secret=otp.generateSecret();

    const uri=otp.generateURI({

        issuer:config.issuer,

        label:email,

        secret,

        algorithm:"sha1",

        digits:config.totpDigits,

        period:config.totpPeriod

    });

    const qr=await qrcode.toDataURL(uri,{

        errorCorrectionLevel:"M",

        width:320,

        margin:2

    });

    return {secret,uri,qr};

}

async function generateCode(secret){

    const otp=await import("otplib");

    return await otp.generate({

        secret,

        algorithm:"sha1",

        digits:config.totpDigits,

        period:config.totpPeriod

    });

}

async function verifyCode(secret,token){

    if(typeof token!=="string" ||
       !/^\d{6}$/.test(token)){

        return false;

    }

    const otp=await import("otplib");

    const result=await otp.verify({

        secret,

        token,

        algorithm:"sha1",

        digits:config.totpDigits,

        period:config.totpPeriod

    });

    return result?.valid===true;

}

module.exports={

    createEnrollment,

    generateCode,

    verifyCode

};