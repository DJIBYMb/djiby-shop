"use strict";

const express=require("express");

const {
    createRequireAdmin
}=require("../middleware/require-admin");

const {
    createAdminManagement
}=require("../services/admin-management");

const {
    createRequireRecentMfa
}=require("../middleware/require-recent-mfa");

function createAdminRouter(db){

    const router=express.Router();

    const requireAdmin=createRequireAdmin(db);

    const recentMfa=createRequireRecentMfa(db);

    const management=createAdminManagement(db);

    const token=req=>req.headers.authorization.slice(7);

    const wrap=fn=>(req,res,next)=>{

        Promise.resolve()

            .then(()=>fn(req,res))

            .catch(next);

    };

    function refused(res){

        return res.status(403).json({

            error:"Operation administrative refusee"

        });

    }

    router.use((req,res,next)=>{

        res.setHeader("Cache-Control","no-store");

        next();

    });

    router.get("/accounts",

        requireAdmin("admins.manage"),

        wrap((req,res)=>{

            const result=management.list(token(req));

            if(!result) return refused(res);

            res.json(result);

        })

    );

    router.post("/accounts/:id",

        requireAdmin("admins.manage"),
        recentMfa,

        wrap((req,res)=>{

            const result=management.assign(

                token(req),

                Number(req.params.id),

                req.body?.role

            );

            if(!result) return refused(res);

            res.json(result);

        })

    );

    router.delete("/accounts/:id",

        requireAdmin("admins.manage"),
        recentMfa,

        wrap((req,res)=>{

            const result=management.disable(

                token(req),

                Number(req.params.id)

            );

            if(!result) return refused(res);

            res.json(result);

        })

    );

    return router;

}

module.exports={createAdminRouter};