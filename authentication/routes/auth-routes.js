"use strict";

const express=require("express");

const {
    registerUser
}=require("../../services/register-user");

const {
    createRequireUser
}=require("../middleware/require-user");

const {
    createAuthAbuse
}=require("../middleware/auth-abuse");

const {
    createTokenService
}=require("../services/auth-token-service");

const {
    createEmailVerification
}=require("../services/email-verification");

const {
    createPasswordService
}=require("../services/password-service");

const {
    createSessionService
}=require("../services/session-service");

const {
    createMfaEnrollmentService
}=require("../services/mfa-enrollment");

const {
    createMfaLoginService
}=require("../services/mfa-login");

function createAuthRouter(db,mailer){

    const router=express.Router();

    const auth=createRequireUser(db);

    const guard=createAuthAbuse(db);

    const tokens=createTokenService(db);

    const email=createEmailVerification(db,mailer);

    const passwords=createPasswordService(db,mailer);

    const sessions=createSessionService(db);

    const enrollment=createMfaEnrollmentService(db);

    const login=createMfaLoginService(db);

    const wrap=fn=>(req,res,next)=>{

        Promise.resolve()

            .then(()=>fn(req,res))

            .catch(next);

    };

    const account=req=>req.body?.email;

    const personal=req=>req.user.email;

    function challengeAccount(req){

        const row=tokens.findValid(

            req.body?.challenge,

            "login_2fa"

        );

        if(!row){

            return "invalid-challenge";

        }

        return db.prepare(`

            SELECT email

            FROM marketplace_users

            WHERE id=?

        `).get(row.user_id)?.email;

    }

    function resetAccount(req){

        const row=tokens.findValid(

            req.body?.token,

            "reset_password"

        );

        if(!row){

            return "invalid-reset";

        }

        return db.prepare(`

            SELECT email

            FROM marketplace_users

            WHERE id=?

        `).get(row.user_id)?.email;

    }

    function invalid(res){

        return res.status(400).json({

            error:"Demande invalide ou expiree"

        });

    }

    function recentMfa(req,res,next){

        const enabled=db.prepare(`

            SELECT enabled

            FROM marketplace_user_2fa

            WHERE user_id=?

        `).get(req.user.id)?.enabled===1;

        const now=Math.floor(Date.now()/1000);

        if(enabled && (

            !req.user.mfa_verified_at ||

            req.user.mfa_verified_at>now ||

            now-req.user.mfa_verified_at>300

        )){

            return res.status(403).json({

                error:"Nouvelle connexion MFA requise"

            });

        }

        next();

    }

    router.use((req,res,next)=>{

        res.setHeader("Cache-Control","no-store");

        next();

    });

    router.post("/register",

        guard("registration",account),

        wrap(async(req,res)=>{

            const body=req.body || {};

            for(const field of [

                "firstName","lastName","email",

                "password","confirmPassword"

            ]){

                if(typeof body[field]!=="string"){

                    return invalid(res);

                }

            }

            let user;

            try{

                user=await registerUser(db,body);

            }catch(error){

                if(error.code==="SQLITE_CONSTRAINT_UNIQUE"){

                    return res.status(202).json({

                        accepted:true

                    });

                }

                if(error.code) throw error;

                return invalid(res);

            }

            await email.requestVerification(user.id);

            res.status(202).json({

                accepted:true

            });

        })

    );

    router.post("/login",

        guard("login",account),

        wrap(async(req,res)=>{

            const result=await login.begin(

                req.body?.email,

                req.body?.password,

                req.body?.deviceName

            );

            if(!result){

                return res.status(401).json({

                    error:"Identifiants incorrects"

                });

            }

            res.json(result);

        })

    );

    router.post("/logout",auth,

        wrap((req,res)=>{

            sessions.revokeSession(

                req.user.id,

                req.user.session_id

            );

            res.json({ok:true});

        })

    );

    router.post("/email/verify",

        guard("email_verification",req=>{

            const row=tokens.findValid(

                req.body?.token,

                "verify_email"

            );

            return row

                ? db.prepare(`

                    SELECT email

                    FROM marketplace_users

                    WHERE id=?

                `).get(row.user_id)?.email

                : "invalid-verification";

        }),

        wrap((req,res)=>{

            const result=email.confirmVerification(

                req.body?.token

            );

            if(!result) return invalid(res);

            res.json(result);

        })

    );

    router.post("/email/resend",

        guard("email_verification",account),

        wrap(async(req,res)=>{

            const address=

                typeof req.body?.email==="string"

                ? req.body.email.trim().toLowerCase()

                : "";

            const user=db.prepare(`

                SELECT id

                FROM marketplace_users

                WHERE email=?

                AND status='active'

            `).get(address);

            if(user){

                await email.requestVerification(user.id);

            }

            res.json({accepted:true});

        })

    );

    router.post("/password/forgot",

        guard("password_reset",account),

        wrap(async(req,res)=>{

            await passwords.requestReset(req.body?.email);

            res.json({accepted:true});

        })

    );

    router.post("/password/reset",

        guard("password_reset",resetAccount),

        wrap(async(req,res)=>{

            const body=req.body || {};

            if(typeof body.password!=="string" ||

               body.password.length<12 ||

               Buffer.byteLength(body.password)>72 ||

               body.password!==body.confirmPassword){

                return invalid(res);

            }

            const result=await passwords.resetPassword(

                body.token,

                body.password,

                body.confirmPassword

            );

            if(!result) return invalid(res);

            res.json(result);

        })

    );

    router.post("/password/change",auth,

        recentMfa,

        guard("password_change",personal),

        wrap(async(req,res)=>{

            const body=req.body || {};

            if(typeof body.password!=="string" ||

               body.password.length<12 ||

               Buffer.byteLength(body.password)>72 ||

               body.password!==body.confirmPassword){

                return invalid(res);

            }

            const result=await passwords.changePassword(

                req.user.id,

                body.currentPassword,

                body.password,

                body.confirmPassword

            );

            if(!result) return invalid(res);

            res.json(result);

        })

    );

    router.post("/mfa/setup",auth,

        guard("mfa_enrollment",personal),

        wrap(async(req,res)=>{

            const result=await enrollment.begin(

                req.user.id,

                req.body?.password

            );

            if(!result) return invalid(res);

            res.json(result);

        })

    );

    router.post("/mfa/confirm",auth,

        guard("mfa_confirmation",personal),

        wrap(async(req,res)=>{

            const result=await enrollment.confirm(

                req.user.id,

                req.body?.code

            );

            if(!result) return invalid(res);

            res.json(result);

        })

    );

    router.post("/mfa/login",

        guard("mfa_login",challengeAccount),

        wrap(async(req,res)=>{

            const result=await login.complete(

                req.body?.challenge,

                req.body?.code,

                req.body?.method || "totp",

                req.body?.deviceName

            );

            if(!result){

                return res.status(401).json({

                    error:"Verification incorrecte ou expiree"

                });

            }

            res.json(result);

        })

    );

    router.get("/mfa/status",auth,

        wrap((req,res)=>{

            res.json(enrollment.status(req.user.id));

        })

    );

    router.get("/sessions",auth,

        wrap((req,res)=>{

            res.json(sessions.listSessions(

                req.user.id,

                req.authToken

            ));

        })

    );

    router.delete("/sessions/:id",auth,

        wrap((req,res)=>{

            const id=Number(req.params.id);

            if(!Number.isSafeInteger(id) || id<1){

                return invalid(res);

            }

            const result=sessions.revokeSession(

                req.user.id,id

            );

            if(!result){

                return res.status(404).json({

                    error:"Session introuvable"

                });

            }

            res.json({ok:true});

        })

    );

    router.delete("/sessions",auth,

        wrap((req,res)=>{

            const count=sessions.revokeAll(req.user.id);

            res.json({revoked:count});

        })

    );

    router.get("/history",auth,

        wrap((req,res)=>{

            res.json(sessions.history(req.user.id));

        })

    );

    router.get("/me",auth,

        wrap((req,res)=>{

            res.json({

                id:req.user.id,

                firstName:req.user.first_name,

                lastName:req.user.last_name,

                email:req.user.email,

                emailVerified:req.user.email_verified===1,

                mfa:enrollment.status(req.user.id)

            });

        })

    );

    return router;

}

module.exports={createAuthRouter};