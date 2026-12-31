"use strict";

window.AdminAPI=(()=>{

    let token=null;

    async function request(path,options={}){

        const headers={Accept:"application/json"};

        if(token){
            headers.Authorization="Bearer "+token;
        }

        const config={
            method:options.method || "GET",
            headers,
            cache:"no-store",
            signal:AbortSignal.timeout(20000)
        };

        if(options.body instanceof FormData){
            config.body=options.body;
        }else if(options.body!==undefined){

            headers["Content-Type"]="application/json";

            config.body=JSON.stringify(options.body);

        }

        const response=await fetch(path,config);

        const data=await response.json();

        if(!response.ok){

            if(response.status===401 && token){

                token=null;

                window.dispatchEvent(
                    new Event("admin-session-expired")
                );

            }

            const error=new Error(
                data.error || "Operation impossible"
            );

            error.status=response.status;

            throw error;

        }

        return data;

    }

    async function download(path){

        if(path!=="/api/v3/admin/finance/export/transactions"){

            throw new Error("Export non autorisé.");

        }

        if(!token){

            throw new Error("Connexion nécessaire.");

        }

        const response=await fetch(path,{

            headers:{

                Authorization:"Bearer "+token,

                Accept:"text/csv"

            },

            cache:"no-store",

            signal:AbortSignal.timeout(20000)

        });

        if(response.status===401){

            token=null;

            window.dispatchEvent(
                new Event("admin-session-expired")
            );

        }

        if(!response.ok){

            throw new Error("Export refusé ou indisponible.");

        }

        const type=response.headers.get("content-type") || "";

        if(!type.toLowerCase().startsWith("text/csv")){

            throw new Error("Format de rapport invalide.");

        }

        return response.blob();

    }

    async function privateImage(path){

        if(!/^\/api\/v3\/(seller|admin)\/images\/[1-9]\d*$/.test(path)){

            throw new Error("Image non autorisée.");

        }

        if(!token){

            throw new Error("Connexion nécessaire.");

        }

        const response=await fetch(path,{

            headers:{
                Authorization:"Bearer "+token
            },

            cache:"no-store",

            signal:AbortSignal.timeout(20000)

        });

        if(!response.ok){

            throw new Error("Image inaccessible.");

        }

        const type=response.headers.get("content-type") || "";

        if(!/^image\/(webp|jpeg|png)(;|$)/i.test(type)){

            throw new Error("Format image invalide.");

        }

        return response.blob();

    }

    
    async function claimEvidence(path){

        if(!/^\/api\/v3\/(?:(?:seller|admin)\/)?claims\/[1-9]\d*\/evidence\/[1-9]\d*$/.test(path))
            throw new Error("Preuve non autorisee.");

        if(!token)
            throw new Error("Connexion necessaire.");

        const response=await fetch(path,{
            headers:{
                Authorization:"Bearer "+token
            },
            cache:"no-store",
            signal:AbortSignal.timeout(30000)
        });

        if(!response.ok)
            throw new Error("Preuve inaccessible.");

        return response.blob();
    }


    
    async function moderationPhoto(url){

        if(!/^\/api\/v3\/admin\/messaging\/moderation\/reports\/[1-9]\d*\/image$/.test(url))
            throw new Error("Adresse photo interdite");

        if(!token)
            throw new Error("Connexion obligatoire");

        const response=await fetch(url,{
            headers:{Authorization:"Bearer "+token},
            cache:"no-store",
            signal:AbortSignal.timeout(20000)
        });

        if(!response.ok){

            if(response.status===401 || response.status===403)
                throw new Error(
                    "Acces refuse ou authentification MFA recente requise."
                );

            throw new Error("Photo indisponible");
        }

        return response.blob();
    }

    return Object.freeze({
        moderationPhoto,

        claimEvidence,
        privateImage,
        download,

        request,

        setToken(value){

            if(typeof value!=="string" ||
               !/^[a-f0-9]{64}$/.test(value)){

                throw new Error("Session invalide");

            }

            token=value;

        },

        clear(){token=null;}

    });

})();
/* SUNUSHOP_CLAIMS_26F */
