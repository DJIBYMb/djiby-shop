"use strict";

const config=require("./security-config");
const {recordSecurityEvent}=require("./security-events");

const forbidden=new Set([
    "__proto__",
    "prototype",
    "constructor"
]);

function validateJson(value){

    let nodes=0;

    function walk(current,depth){

        nodes++;

        if(depth>config.maxJsonDepth ||
           nodes>config.maxJsonNodes)
            return false;

        if(current===null)
            return true;

        if(typeof current==="number")
            return Number.isFinite(current);

        if(typeof current==="string" ||
           typeof current==="boolean")
            return true;

        if(typeof current!=="object")
            return false;

        if(Array.isArray(current))
            return current.every(v=>walk(v,depth+1));

        for(const key of Object.keys(current)){

            if(forbidden.has(key))
                return false;

            if(!walk(current[key],depth+1))
                return false;

        }

        return true;

    }

    return walk(value,0);

}

function jsonGuard(req,res,next){

    if(!req.is("application/json") ||
       req.body===undefined)
        return next();

    if(req.body===null ||
       typeof req.body!=="object" ||
       Array.isArray(req.body) ||
       !validateJson(req.body)){

        recordSecurityEvent("INVALID_JSON",req);

        return res.status(400).json({
            error:"Donnees JSON invalides"
        });

    }

    next();

}

module.exports={validateJson,jsonGuard};