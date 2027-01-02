"use strict";

window.SellerAPI=(()=>{

    let token=null;

    /* SUNUSHOP_SESSION_GUARD_G7B4 */
    let sessionVersion=0;

    async function request(path,options={}){
        const requestSessionVersion=sessionVersion;

        const headers={Accept:"application/json"};

        if(token){
            headers.Authorization="Bearer "+token;
        }

        const config={
            method:options.method || "GET",
            headers,
            cache:"no-store",
            signal:AbortSignal.timeout(60000)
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

            if(response.status===401 &&
               token &&
               requestSessionVersion===sessionVersion){

                token=null;
                sessionVersion++;

                window.dispatchEvent(
                    new Event("seller-session-expired")
                );

            }

            throw new Error(
                data.error || "Operation impossible"
            );

        }

        return data;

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


    
    async function messagingPhoto(url){

        if(!/^\/api\/v3\/messaging\/conversations\/[1-9]\d*\/images\/[1-9]\d*$/.test(url))
            throw new Error("Photo non autorisee");

        if(!token)
            throw new Error("Connexion obligatoire");

        const response=await fetch(url,{
            headers:{Authorization:"Bearer "+token},
            cache:"no-store",
            signal:AbortSignal.timeout(20000)
        });

        if(!response.ok)
            throw new Error("Photo inaccessible");

        return response.blob();
    }

    return Object.freeze({
        messagingPhoto,

        claimEvidence,
        privateImage,

        request,

        setToken(value){

            if(typeof value!=="string" ||
               !/^[a-f0-9]{64}$/.test(value)){

                throw new Error("Session invalide");

            }

            token=value;
            sessionVersion++;

        },

        clear(){
            token=null;
            sessionVersion++;
            window.sunuMessaging?.clear();
        },

        sessionVersion(){return sessionVersion;},

        connected(){return token!==null;}

    });

})();
/* SUNUSHOP_CLAIMS_26F */
