"use strict";

const crypto=require("node:crypto");

const {
    createRequireUser
}=require(
    "../authentication/middleware/require-user"
);

function createCommercialUser(db){

    const requireUser=createRequireUser(db);

    return function commercialUser(req,res,next){

        return requireUser(req,res,()=>{

            if(!req.user ||
               !Number.isSafeInteger(req.user.id) ||
               req.user.email_verified!==1){

                return res.status(403).json({
                    error:"Compte non autorise"
                });

            }

            const token=req.authToken;

            if(typeof token!=="string" ||
               !/^[a-f0-9]{64}$/.test(token)){

                return res.status(401).json({
                    error:"Session invalide"
                });

            }

            req.tokenHash=crypto
                .createHash("sha256")
                .update(token)
                .digest("hex");

            next();

        });

    };

}

module.exports={createCommercialUser};