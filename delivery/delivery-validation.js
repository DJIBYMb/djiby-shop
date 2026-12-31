"use strict";

function invalid(message){

    const error=new Error(message);
    error.status=400;
    throw error;

}

function text(value,max,required=true){

    if(value===undefined || value===null){

        if(required) invalid("Information obligatoire");
        return "";

    }

    if(typeof value!=="string")
        invalid("Information invalide");

    const result=value.trim();

    if((required && !result) ||
       result.length>max ||
       /[\u0000-\u001f\u007f]/.test(result)){

        invalid("Information invalide");

    }

    return result;

}

function validateAddress(data){

    const country=text(data.country,2).toUpperCase();

    if(!["FR","SN"].includes(country))
        invalid("Pays non disponible");

    const phone=text(data.phone,30);

    if(!/^\+?[0-9 ()-]{7,30}$/.test(phone) ||
       phone.replace(/\D/g,"").length<7 ||
       phone.replace(/\D/g,"").length>15){

        invalid("Telephone invalide");

    }

    const postalCode=text(data.postalCode,20,false);

    if(country==="FR" && !/^\d{5}$/.test(postalCode))
        invalid("Code postal francais invalide");

    if(data.isDefault!==undefined &&
       typeof data.isDefault!=="boolean"){

        invalid("Adresse principale invalide");

    }

    return {

        recipient:text(data.recipient,120),
        phone,
        country,
        city:text(data.city,100),
        postalCode,
        addressLine:text(data.addressLine,250),
        additionalInfo:text(data.additionalInfo,300,false),
        isDefault:data.isDefault===true

    };

}

function integer(value,min,max){

    if(!Number.isSafeInteger(value) ||
       value<min || value>max){

        invalid("Valeur numerique invalide");

    }

    return value;

}

function validateRate(data){

    const country=text(data.country,2).toUpperCase();
    const currency=text(data.currency,3).toUpperCase();

    if(!["FR","SN"].includes(country))
        invalid("Destination invalide");

    if(!["EUR","XOF"].includes(currency))
        invalid("Devise invalide");

    const minDays=integer(data.minDays,1,365);
    const maxDays=integer(data.maxDays,minDays,365);

    if(data.enabled!==undefined &&
       typeof data.enabled!=="boolean"){

        invalid("Activation invalide");

    }

    return {

        country,
        currency,
        fee:integer(data.fee,0,100000000),

        freeThreshold:data.freeThreshold==null
            ? null
            : integer(data.freeThreshold,1,1000000000),

        minDays,
        maxDays,
        enabled:data.enabled!==false

    };

}

module.exports={
    validateAddress,
    validateRate
};