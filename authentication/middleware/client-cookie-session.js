"use strict";

const crypto=require("node:crypto");

function createClientCookieSession(db,production){

    const name=production
        ? "__Host-sunushop-client"
        : "sunushop-client-local";

    const options={
        httpOnly:true,
        secure:production,
        sameSite:"strict",
        path:"/"
    };

    const hash=token=>
        crypto.createHash("sha256")
            .update(token)
            .digest("hex");

    const findSession=db.prepare(`
        SELECT s.id,s.expires_at
        FROM marketplace_sessions s
        JOIN marketplace_users u
            ON u.id=s.user_id
        LEFT JOIN marketplace_admin_accounts a
            ON a.user_id=u.id
        WHERE s.token_hash=?
          AND s.expires_at>unixepoch()
          AND u.status='active'
          AND u.email_verified=1
          AND COALESCE(a.status,'disabled')<>'active'
    `);

    function readCookie(req){

        const values=String(req.headers.cookie || "")
            .split(";")
            .map(value=>value.trim())
            .filter(value=>value.startsWith(name+"="));

        if(values.length!==1) return null;

        const token=values[0].slice(name.length+1);

        return /^[a-f0-9]{64}$/.test(token)
            ? token
            : null;
    }

    const clearedResponses=new WeakSet();

    function clear(res){

        if(clearedResponses.has(res)){
            return;
        }

        res.clearCookie(name,options);

        clearedResponses.add(res);
    }

    return function(req,res,next){

        if(!req.path.startsWith("/api/")){
            return next();
        }

        const optedIn=
            req.get("X-SunuShop-Client")==="1";

        if(!optedIn){
            return next();
        }

        const site=req.get("Sec-Fetch-Site");

        if(site && site!=="same-origin"){

            return res.status(403).json({
                error:"Origine non autorisee"
            });
        }

        const safeMethod=[
            "GET","HEAD","OPTIONS"
        ].includes(req.method);

        if(!safeMethod){

            const origin=req.get("Origin");

            const expected=
                (production ? "https://" : "http://")+
                req.get("Host");

            if(origin!==expected){

                return res.status(403).json({
                    error:"Protection CSRF"
                });
            }
        }

        const pathname=req.path.toLowerCase();

        // Aucun acces administratif par cookie client.

        if(/(?:^|\/)admin(?:[-\/]|$)/.test(pathname)){
            return next();
        }

        const loginRequest=
            req.method==="POST" &&
            [
                "/api/auth/login",
                "/api/auth/mfa/login"
            ].includes(pathname);

        const previous=readCookie(req);

        if(previous && !loginRequest &&
           !req.headers.authorization){

            const session=findSession.get(hash(previous));

            if(session){

                req.headers.authorization=
                    "Bearer "+previous;

            }else{

                clear(res);
            }
        }

        const originalJson=res.json.bind(res);

        res.json=function(body){

            if(loginRequest &&
               res.statusCode<300 &&
               body &&
               typeof body.token==="string" &&
               /^[a-f0-9]{64}$/.test(body.token)){

                const session=findSession.get(
                    hash(body.token)
                );

                if(!session){

                    // Ne pas creer de cookie administratif.
                    clear(res);
                    return originalJson(body);
                }

                const remaining=
                    session.expires_at-
                    Math.floor(Date.now()/1000);

                if(remaining>0){

                    if(previous &&
                       previous!==body.token){

                        const old=findSession.get(
                            hash(previous)
                        );

                        if(old){

                            db.prepare(`
                                DELETE FROM marketplace_sessions
                                WHERE id=?
                            `).run(old.id);
                        }
                    }

                    res.cookie(name,body.token,{
                        ...options,
                        maxAge:Math.min(
                            remaining,86400
                        )*1000
                    });

                    const result={...body};

                    delete result.token;

                    result.cookieSession=true;

                    return originalJson(result);
                }
            }

            if(previous &&
               (
                   res.statusCode===401 ||
                   !findSession.get(hash(previous))
               )){

                clear(res);
            }

            return originalJson(body);
        };

        next();
    };
}

module.exports={createClientCookieSession};