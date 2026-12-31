"use strict";

const {
    createAbuseProtection
}=require("../services/abuse-protection");

function createAuthAbuse(db){

    const protection=createAbuseProtection(db);

    return function guard(action,resolveAccount){

        return function(req,res,next){

            const account=resolveAccount(req);

            const normalized=

                typeof account==="string" &&
                account.trim().length>0 &&
                account.length<=254

                ? account.trim().toLowerCase()

                : "invalid-account";

            const result=protection.reserve(

                action,

                normalized,

                req.ip || req.socket.remoteAddress

            );

            if(!result.allowed){

                res.setHeader(

                    "Retry-After",

                    String(result.retryAfter)

                );

                return res.status(429).json({

                    error:"Trop de tentatives. Reessayez plus tard."

                });

            }

            next();

        };

    };

}

module.exports={createAuthAbuse};