"use strict";

const config=require("../auth-config");

async function verifyCurrentStep(secret,code){

    if(typeof code!=="string" ||
       !/^\d{6}$/.test(code)){

        return null;

    }

    const otp=await import("otplib");

    const before=Math.floor(
        Date.now()/1000/config.totpPeriod
    );

    const result=await otp.verify({

        secret,

        token:code,

        algorithm:"sha1",

        digits:config.totpDigits,

        period:config.totpPeriod

    });

    const after=Math.floor(
        Date.now()/1000/config.totpPeriod
    );

    if(before!==after || result?.valid!==true){

        return null;

    }

    return before;

}

function consumeStep(db,userId,step,encryptedSecret){

    if(!Number.isSafeInteger(step) || step<0){

        return false;

    }

    const current=Math.floor(
        Date.now()/1000/config.totpPeriod
    );

    if(step!==current){

        return false;

    }

    const result=db.prepare(`

        UPDATE marketplace_user_2fa

        SET last_used_step=?

        WHERE user_id=?

        AND enabled=1

        AND encrypted_secret=?

        AND (

            last_used_step IS NULL

            OR last_used_step<?

        )

    `).run(

        step,

        userId,

        encryptedSecret,

        step

    );

    return result.changes===1;

}

module.exports={

    verifyCurrentStep,

    consumeStep

};