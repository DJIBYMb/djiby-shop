"use strict";

const fs=require("node:fs");
const path=require("node:path");
const crypto=require("node:crypto");

const {
    sanitizeImage
}=require("../security/secure-images");

const uploadDir=require("../production-config").uploadDirectory;

function validFilename(filename){

    return typeof filename==="string" &&
        /^[a-f0-9-]{36}\.(webp|jpg|png)$/.test(
            filename
        );

}

async function saveImage(buffer){

    const result=await sanitizeImage(buffer);

    fs.mkdirSync(uploadDir,{recursive:true});

    const filename=crypto.randomUUID()+".webp";

    fs.writeFileSync(
        path.join(uploadDir,filename),
        result.buffer,
        {flag:"wx"}
    );

    return filename;

}

function removeFile(filename){

    if(!validFilename(filename)) return false;

    try{

        fs.unlinkSync(path.join(uploadDir,filename));

        return true;

    }catch(error){

        if(error.code==="ENOENT") return true;

        console.warn("IMAGE_CLEANUP_REQUIRED");

        return false;

    }

}

function sendImage(res,filename){

    if(!validFilename(filename)){

        return res.status(404).json({
            error:"Image inaccessible"
        });

    }

    const file=path.join(uploadDir,filename);

    res.setHeader("Cache-Control","private, no-store");

    res.setHeader(
        "X-Content-Type-Options",
        "nosniff"
    );

    res.sendFile(file,error=>{

        if(error && !res.headersSent){

            res.status(404).json({
                error:"Image inaccessible"
            });

        }else if(error){

            res.destroy();

        }

    });

}

module.exports={
    validFilename,
    saveImage,
    removeFile,
    sendImage
};