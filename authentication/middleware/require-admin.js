"use strict";

const {
    createAdminAccess
}=require("../services/admin-access");

const {
    validPermission
}=require("../services/admin-permissions");

function createRequireAdmin(db){

    const access=createAdminAccess(db);

    return function requireAdmin(permission){

        if(!validPermission(permission)){

            throw new Error(

                "Permission administrative inconnue"

            );

        }

        return function(req,res,next){

            const authorization=

                req.headers.authorization;

            if(typeof authorization!=="string" ||

               !/^Bearer [a-f0-9]{64}$/.test(authorization)){

                return res.status(401).json({

                    error:"Connexion requise"

                });

            }

            const token=authorization.slice(7);

            const admin=access.authenticate(token);

            if(!admin){

                return res.status(403).json({

                    error:"Acces administratif refuse"

                });

            }

            if(!admin.permissions.includes(permission)){

                return res.status(403).json({

                    error:"Permission insuffisante"

                });

            }

            req.marketplaceAdmin=admin;

            next();

        };

    };

}

module.exports={createRequireAdmin};