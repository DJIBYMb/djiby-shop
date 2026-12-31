
"use strict";

const crypto=require("node:crypto");
const createMessaging=require("./messaging-service");

module.exports=function createImages(db){

    const messaging=createMessaging(db);

    const MAX_SIZE=2*1024*1024;

    function fail(status,message){

        const error=new Error(message);
        error.status=status;
        throw error;
    }

    function validate(file){

        if(!file || !Buffer.isBuffer(file.buffer))
            fail(400,"Photo obligatoire");

        const buffer=file.buffer;

        if(buffer.length<12 || buffer.length>MAX_SIZE)
            fail(400,"Taille photo invalide");

        const png=buffer.subarray(0,8).equals(
            Buffer.from([137,80,78,71,13,10,26,10])
        );

        const jpeg=
            buffer[0]===255 &&
            buffer[1]===216 &&
            buffer[2]===255 &&
            buffer[buffer.length-2]===255 &&
            buffer[buffer.length-1]===217;

        let mime;

        if(png && file.mimetype==="image/png"){

            mime="image/png";

        }else if(jpeg && file.mimetype==="image/jpeg"){

            mime="image/jpeg";

        }else{

            fail(400,"Format photo non autorise");
        }

        return {
            buffer,
            mime,
            size:buffer.length,
            sha256:crypto.createHash("sha256")
                .update(buffer).digest("hex")
        };
    }

    function upload(userId,conversationId,file,clientKey){

        const image=validate(file);

        if(typeof clientKey!=="string" ||
           !/^[a-zA-Z0-9_-]{16,80}$/.test(clientKey))
            fail(400,"Cle invalide");

        return db.transaction(()=>{

            messaging.details(userId,conversationId);

            const previous=db.prepare(
                "SELECT m.id,m.body,i.sha256 "+
                "FROM marketplace_messages m "+
                "LEFT JOIN marketplace_message_images i "+
                "ON i.message_id=m.id "+
                "WHERE m.conversation_id=? "+
                "AND m.sender_id=? AND m.client_key=?"
            ).get(conversationId,userId,clientKey);

            if(previous){

                if(previous.sha256!==image.sha256)
                    fail(409,"Cle deja utilisee");

                return {
                    messageId:previous.id,
                    existing:true
                };
            }

            const usage=db.prepare(
                "SELECT COUNT(*) AS n,"+
                "COALESCE(SUM(i.size),0) AS bytes "+
                "FROM marketplace_message_images i "+
                "JOIN marketplace_messages m "+
                "ON m.id=i.message_id "+
                "WHERE m.sender_id=? "+
                "AND i.created_at>unixepoch()-86400"
            ).get(userId);

            if(usage.n>=20 ||
               usage.bytes+image.size>20*1024*1024)
                fail(429,"Limite quotidienne de photos atteinte");

            const result=messaging.send(
                userId,conversationId,{
                    body:"Photo jointe",
                    clientKey
                }
            );

            db.prepare(
                "INSERT INTO marketplace_message_images "+
                "(message_id,mime_type,size,sha256,content) "+
                "VALUES (?,?,?,?,?)"
            ).run(
                result.id,image.mime,image.size,
                image.sha256,image.buffer
            );

            return {
                messageId:result.id,
                existing:false
            };

        }).immediate();
    }

    function list(userId,conversationId,before){

        const details=messaging.details(
            userId,conversationId,before
        );

        const images=[];

        for(const message of details.messages){

            if(message.hidden) continue;

            const image=db.prepare(
                "SELECT id,message_id,mime_type,size "+
                "FROM marketplace_message_images "+
                "WHERE message_id=?"
            ).get(message.id);

            if(image) images.push(image);
        }

        return images;
    }

    function download(userId,conversationId,imageId){

        messaging.details(userId,conversationId);

        const image=db.prepare(
            "SELECT i.mime_type,i.content,i.size "+
            "FROM marketplace_message_images i "+
            "JOIN marketplace_messages m "+
            "ON m.id=i.message_id "+
            "WHERE i.id=? "+
            "AND m.conversation_id=? "+
            "AND m.hidden=0"
        ).get(imageId,conversationId);

        if(!image)
            fail(404,"Photo inaccessible");

        return image;
    }

    return {upload,list,download,validate};
};
