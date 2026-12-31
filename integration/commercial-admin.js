"use strict";

const {
    createRequireAdmin
}=require(
    "../authentication/middleware/require-admin"
);

const {
    createRequireRecentMfa
}=require(
    "../authentication/middleware/require-recent-mfa"
);

const {
    permissionFor
}=require("./commercial-permissions");

function createCommercialAdmin(db){

    const requireAdmin=createRequireAdmin(db);

    const recentMfa=createRequireRecentMfa(db);

    return function commercialAdmin(req,res,next){

        const route=req.route?.path;

        if(typeof route!=="string"){

            return res.status(403).json({
                error:"Route administrative inconnue"
            });

        }

        const permission=permissionFor(
            req.method,
            route
        );

        if(!permission){

            return res.status(403).json({
                error:"Permission non configuree"
            });

        }

        return requireAdmin(permission)(
            req,
            res,
            ()=>{

                if(!["GET","HEAD","OPTIONS"].includes(
                    req.method
                )){

                    return recentMfa(
                        req,res,next
                    );

                }

                next();

            }
        );

    };

}

module.exports={createCommercialAdmin};