"use strict";

const multer=require("multer");

const {
    createShopService
}=require("./shop-service");

const {
    saveImage,
    removeFile,
    sendImage
}=require("./image-storage");

const {
    createRequireAdmin
}=require("../authentication/middleware/require-admin");

const {
    rateLimit
}=require("express-rate-limit");

function installShopRoutes(ctx){

    const {
        app,db,auth,approvedSeller,route
    }=ctx;

    const service=createShopService(db);

    const requireAdmin=createRequireAdmin(db);

    const uploadLimiter=rateLimit({

        windowMs:60000,

        limit:10,

        standardHeaders:"draft-7",

        legacyHeaders:false,

        message:{
            error:"Trop de telechargements"
        }

    });

    const upload=multer({

        storage:multer.memoryStorage(),

        limits:{
            fileSize:5*1024*1024,
            files:1,
            fields:0,
            parts:2
        }

    }).single("image");

    let activeUploads=0;

    function uploadGuard(req,res,next){

        if(activeUploads>=2){

            return res.status(503).json({
                error:"Moteur image occupe"
            });

        }

        activeUploads++;

        let released=false;

        function release(){

            if(released) return;

            released=true;

            activeUploads--;

        }

        res.once("finish",release);
        res.once("close",release);

        upload(req,res,error=>{

            if(error){

                return res.status(400).json({
                    error:"Image invalide ou trop volumineuse"
                });

            }

            next();

        });

    }

    function id(value){

        if(!/^[1-9]\d*$/.test(String(value))){

            return null;

        }

        const number=Number(value);

        return Number.isSafeInteger(number)
            ? number
            : null;

    }

    function notFound(res){

        return res.status(404).json({
            error:"Ressource inaccessible"
        });

    }

    app.patch(
        "/api/v3/seller/shops/:id",
        auth,approvedSeller,
        route((req,res)=>{

            const shopId=id(req.params.id);

            if(!shopId) return notFound(res);

            const result=service.updateShop(
                shopId,
                req.seller.id,
                req.user.id,
                req.body
            );

            if(!result) return notFound(res);

            if(result.invalid){

                return res.status(400).json({
                    error:"Informations boutique invalides"
                });

            }

            res.json({
                ok:true,
                shop:result
            });

        })
    );

    app.post(
        "/api/v3/seller/shops/:id/images/:kind",
        auth,approvedSeller,uploadLimiter,

        (req,res,next)=>{

            if(!["logo","banner"].includes(
                req.params.kind
            )){

                return res.status(400).json({
                    error:"Type image invalide"
                });

            }

            if(!service.ownedShop(
                id(req.params.id),
                req.seller.id
            )){

                return notFound(res);

            }

            next();

        },

        uploadGuard,

        route(async(req,res)=>{

            if(!req.file){

                return res.status(400).json({
                    error:"Image obligatoire"
                });

            }

            let filename;

            try{

                filename=await saveImage(
                    req.file.buffer
                );

            }catch(error){

                return res.status(
                    error.code==="IMAGE_BUSY"
                        ? 503 : 400
                ).json({
                    error:"Traitement image impossible"
                });

            }

            let result;

            try{

                result=service.setShopImage(
                    id(req.params.id),
                    req.seller.id,
                    req.user.id,
                    req.params.kind,
                    filename
                );

            }catch(error){

                removeFile(filename);

                throw error;

            }

            if(!result){

                removeFile(filename);

                return notFound(res);

            }

            // Ancienne image conservee pour nettoyage
            // controle ulterieur.

            res.status(201).json({

                ok:true,

                url:"/api/v3/shops/"+
                    req.params.id+
                    "/images/"+
                    req.params.kind

            });

        })
    );

    app.get(
        "/api/v3/shops/:id/images/:kind",
        route((req,res)=>{

            const shop=db.prepare(`
                SELECT s.logo_url,s.banner_url
                FROM marketplace_shops s
                JOIN marketplace_sellers v
                    ON v.id=s.seller_id
                JOIN marketplace_users u
                    ON u.id=v.user_id
                WHERE s.id=?
                AND s.status='active'
                AND v.status='approved'
                AND u.status='active'
            `).get(id(req.params.id));

            if(!shop) return notFound(res);

            const filename=req.params.kind==="logo"
                ? shop.logo_url
                : req.params.kind==="banner"
                    ? shop.banner_url
                    : null;

            return sendImage(res,filename);

        })
    );

    app.get(
        "/api/v3/seller/products/:id/images",
        auth,approvedSeller,
        route((req,res)=>{

            const product=service.ownedProduct(
                id(req.params.id),
                req.seller.id
            );

            if(!product) return notFound(res);

            res.json(
                service.listImages(product.id).map(
                    image=>({

                        id:image.id,

                        url:"/api/v3/seller/images/"+
                            image.id

                    })
                )
            );

        })
    );

    app.get(
        "/api/v3/seller/images/:id",
        auth,approvedSeller,
        route((req,res)=>{

            const image=service.getImage(
                id(req.params.id)
            );

            if(!image ||
               !service.ownedProduct(
                    image.product_id,
                    req.seller.id
               )){

                return notFound(res);

            }

            return sendImage(res,image.filename);

        })
    );

    app.delete(
        "/api/v3/seller/products/:id/images/:imageId",
        auth,approvedSeller,
        route((req,res)=>{

            const image=service.removeImage(

                id(req.params.id),

                id(req.params.imageId),

                req.seller.id,

                req.user.id

            );

            if(!image) return notFound(res);

            const cleaned=removeFile(image.filename);

            res.json({

                ok:true,

                status:"pending",

                cleanupRequired:!cleaned

            });

        })
    );

    app.get(
        "/api/v3/admin/products/:id/images",
        requireAdmin("products.read"),
        route((req,res)=>{

            const product=db.prepare(`
                SELECT id
                FROM marketplace_products
                WHERE id=?
            `).get(id(req.params.id));

            if(!product) return notFound(res);

            res.json(
                service.listImages(product.id).map(
                    image=>({

                        id:image.id,

                        url:"/api/v3/admin/images/"+
                            image.id

                    })
                )
            );

        })
    );

    app.get(
        "/api/v3/admin/images/:id",
        requireAdmin("products.read"),
        route((req,res)=>{

            const image=service.getImage(
                id(req.params.id)
            );

            if(!image) return notFound(res);

            return sendImage(res,image.filename);

        })
    );

}

module.exports={installShopRoutes};