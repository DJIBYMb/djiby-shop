
"use strict";

const createModeration=require("./moderation-service");

const {createRequireAdmin}=require(
    "../authentication/middleware/require-admin"
);

const {createRequireRecentMfa}=require(
    "../authentication/middleware/require-recent-mfa"
);

module.exports=function installModeration({app,db}){

    const service=createModeration(db);

    const admin=createRequireAdmin(db)("admins.manage");
    const recentMfa=createRequireRecentMfa(db);

    const prefix="/api/v3/admin/messaging/moderation";

    function wrap(fn){

        return (req,res,next)=>{

            try{

                fn(req,res);

            }catch(error){

                if([400,403,404,409,429].includes(error.status)){

                    return res.status(error.status).json({
                        error:error.message
                    });
                }

                next(error);
            }
        };
    }

    app.get(prefix+"/summary",admin,wrap((req,res)=>{

        res.setHeader("Cache-Control","private, no-store");

        res.json(service.summary());
    }));

    app.get(prefix+"/reports",admin,wrap((req,res)=>{

        const status=req.query.status ?? "pending";

        const before=req.query.before===undefined
            ? undefined
            : Number(req.query.before);

        res.setHeader("Cache-Control","private, no-store");

        res.json(service.list(status,before));
    }));

    app.get(
        prefix+"/reports/:id/image",
        admin,recentMfa,
        wrap((req,res)=>{

            const image=service.photo(
                req.marketplaceAdmin.userId,
                Number(req.params.id)
            );

            res.setHeader(
                "Cache-Control","private, no-store"
            );

            res.setHeader(
                "X-Content-Type-Options","nosniff"
            );

            res.setHeader(
                "Content-Disposition",
                'attachment; filename="photo-signalee.'+
                (image.mime_type==="image/png"?"png":"jpg")+'"'
            );

            res.type("application/octet-stream");

            res.send(image.content);
        })
    );
};
