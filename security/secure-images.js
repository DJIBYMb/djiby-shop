"use strict";

const sharp=require("sharp");
const config=require("./security-config");

const formats=new Set(["jpeg","png","webp"]);

let active=0;

async function sanitizeImage(buffer){

    if(!Buffer.isBuffer(buffer) ||
       buffer.length===0 ||
       buffer.length>config.maxImageBytes){

        throw new Error("Taille image invalide");

    }

    if(active>=config.maxConcurrentImages){

        const error=new Error("Moteur image occupe");
        error.code="IMAGE_BUSY";
        throw error;

    }

    active++;

    try {

        const options={
            limitInputPixels:config.maxImagePixels,
            failOn:"warning",
            animated:false
        };

        const metadata=await sharp(
            buffer,options
        ).metadata();

        if(!formats.has(metadata.format))
            throw new Error("Format image interdit");

        if(!metadata.width ||
           !metadata.height ||
           metadata.width*metadata.height>
               config.maxImagePixels){

            throw new Error("Dimensions invalides");

        }

        if((metadata.pages||1)>1)
            throw new Error("Image animee interdite");

        const output=await sharp(buffer,options)
            .rotate()
            .resize({
                width:config.maxImageDimension,
                height:config.maxImageDimension,
                fit:"inside",
                withoutEnlargement:true
            })
            .webp({
                quality:config.imageQuality,
                effort:4
            })
            .toBuffer();

        if(output.length>config.maxImageOutputBytes)
            throw new Error("Image finale trop volumineuse");

        return {
            buffer:output,
            extension:"webp",
            mime:"image/webp"
        };

    } finally {

        active--;

    }

}

module.exports={sanitizeImage};