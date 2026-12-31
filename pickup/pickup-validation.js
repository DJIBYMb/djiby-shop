
"use strict";

function invalid(message){

    const error = new Error(message);

    error.status = 400;

    throw error;
}

function text(value,max,required=true){

    if(value == null && !required){
        return "";
    }

    if(typeof value !== "string"){
        invalid("Information invalide");
    }

    const result = value.trim();

    if((required && !result) ||
       result.length > max ||
       Array.from(result).some(char => { const n = char.charCodeAt(0); return (n < 32 && ![9,10,13].includes(n)) || n === 127; })){

        invalid("Information invalide");
    }

    return result;
}

function validateSettings(data){

    if(!data || typeof data.enabled !== "boolean"){
        invalid("Activation invalide");
    }

    return {
        enabled:data.enabled,

        address:text(
            data.address,500,data.enabled
        ),

        openingHours:text(
            data.openingHours,500,data.enabled
        ),

        instructions:text(
            data.instructions,1000,false
        )
    };
}

module.exports = {validateSettings};
