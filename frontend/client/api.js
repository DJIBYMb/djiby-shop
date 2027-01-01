"use strict";

window.MarketplaceAPI=(()=>{

    let token=null;
    let cookieConnected=false;

    function connected(){
        return token!==null || cookieConnected;
    }

    function sessionHeaders(){

        const headers={
            "X-SunuShop-Client":"1"
        };

        if(token){
            headers.Authorization="Bearer "+token;
        }

        return headers;
    }

    async function restoreSession(){

        const response=await fetch("/api/auth/me",{
            headers:sessionHeaders(),
            credentials:"same-origin",
            cache:"no-store",
            signal:AbortSignal.timeout(10000)
        });

        if(response.status===401){
            cookieConnected=false;
            return false;
        }

        if(!response.ok){
            throw new Error("Session temporairement indisponible");
        }

        const profile=await response.json();

        cookieConnected=
            Number.isSafeInteger(profile.id) &&
            profile.emailVerified===true;

        return cookieConnected;
    }

    async function request(path,options={}){

        const headers={
            Accept:"application/json", ...sessionHeaders()
        };

        if(token){
            headers.Authorization="Bearer "+token;
        }

        if(options.headers){
            Object.assign(headers,options.headers);
        }

        const config={
            method:options.method || "GET", credentials:"same-origin",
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

            if(response.status===401 && connected()){ cookieConnected=false;
                token=null;
                window.dispatchEvent(new Event("session-expired"));
            }

            throw new Error(
                data.error || "Operation impossible"
            );

        }

        return data;

    }

    
    async function claimEvidence(path){

        if(!/^\/api\/v3\/(?:(?:seller|admin)\/)?claims\/[1-9]\d*\/evidence\/[1-9]\d*$/.test(path))
            throw new Error("Preuve non autorisee.");

        if(!connected())
            throw new Error("Connexion necessaire.");

        const response=await fetch(path,{
            headers:{
                ...sessionHeaders()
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

        if(!connected())
            throw new Error("Connexion obligatoire");

        const response=await fetch(url,{
            headers:{...sessionHeaders()},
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

        request,

        restoreSession,

        acceptLogin(result){

            if(result?.cookieSession===true){
                token=null;
                cookieConnected=true;
                return;
            }

            this.setToken(result.token);
        },

        setToken(value){

            if(typeof value!=="string" ||
               !/^[a-f0-9]{64}$/.test(value)){

                throw new Error("Session invalide");

            }

            cookieConnected=false; token=value;

        },

        clearToken(){token=null;cookieConnected=false;window.sunuMessaging?.clear();},

        connected

    });

})();
/* SUNUSHOP_CLAIMS_26F */
