"use strict";

function disableLegacyAuth(app){

    const routes=[
        ["post","/api/register"],
        ["post","/api/login"],
        ["post","/api/logout"]
    ];

    for(const [method,path] of routes){

        app[method](path,(req,res)=>{

            res.status(410).json({

                error:"Ancienne authentification desactivee",

                replacement:path.replace(
                    "/api/",
                    "/api/auth/"
                )

            });

        });

    }

}

module.exports={disableLegacyAuth};