
"use strict";

const multer=require("multer");
const createImages=require("./image-service");

module.exports=function installImages({app,db,auth}){

    const service=createImages(db);

    const prefix=
        "/api/v3/messaging/conversations/:id/images";

    const upload=multer({

        storage:multer.memoryStorage(),

        limits:{
            fileSize:2*1024*1024,
            files:1,
            fields:1,
            fieldSize:100,
            parts:3
        }

    }).single("image");

    function receive(req,res,next){

        upload(req,res,error=>{

            if(error){

                return res.status(400).json({
                    error:"Photo invalide ou trop volumineuse"
                });
            }

            next();
        });
    }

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

    app.post(prefix,auth,receive,wrap((req,res)=>{

        const result=service.upload(
            req.user.id,
            Number(req.params.id),
            req.file,
            req.body.clientKey
        );

        res.status(201).json(result);
    }));

    app.get(prefix,auth,wrap((req,res)=>{

        const before=req.query.before===undefined
            ? undefined
            : Number(req.query.before);

        res.json(service.list(
            req.user.id,
            Number(req.params.id),
            before
        ));
    }));

    app.get(prefix+"/:imageId",auth,wrap((req,res)=>{

        const image=service.download(
            req.user.id,
            Number(req.params.id),
            Number(req.params.imageId)
        );

        res.setHeader("Cache-Control","private, no-store");

        res.setHeader(
            "X-Content-Type-Options","nosniff"
        );

        res.setHeader(
            "Content-Disposition",
            'attachment; filename="sunushop-photo.'+
            (image.mime_type==="image/png"?"png":"jpg")+'"'
        );

        res.type("application/octet-stream");

        res.send(image.content);
    }));
};
