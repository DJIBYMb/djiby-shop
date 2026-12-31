
"use strict";

module.exports=function createMessaging(db){

    function fail(status,message){
        const error=new Error(message);
        error.status=status;
        throw error;
    }

    function positive(value){
        if(!Number.isSafeInteger(value)||value<1)
            fail(400,"Identifiant invalide");
        return value;
    }

    function clean(value,max){

        if(typeof value!=="string")
            fail(400,"Texte invalide");

        const text=value.trim();

        if(!text || text.length>max)
            fail(400,"Longueur du texte invalide");

        return text;
    }

    function access(userId,id){

        positive(id);

        const row=db.prepare(
            "SELECT c.*,s.name AS shop_name,"+
            "p.name AS product_name "+
            "FROM marketplace_conversations c "+
            "JOIN marketplace_shops s ON s.id=c.shop_id "+
            "LEFT JOIN marketplace_products p ON p.id=c.product_id "+
            "WHERE c.id=? AND "+
            "(c.buyer_id=? OR c.seller_user_id=?)"
        ).get(id,userId,userId);

        if(!row)
            fail(404,"Conversation inaccessible");

        return row;
    }

    function other(row,userId){
        return row.buyer_id===userId
            ? row.seller_user_id
            : row.buyer_id;
    }

    function blocked(a,b){

        return Boolean(db.prepare(
            "SELECT 1 FROM marketplace_message_blocks "+
            "WHERE (blocker_id=? AND blocked_id=?) "+
            "OR (blocker_id=? AND blocked_id=?)"
        ).get(a,b,b,a));
    }

    function activeUser(id){

        return Boolean(db.prepare(
            "SELECT id FROM marketplace_users "+
            "WHERE id=? AND status='active' "+
            "AND email_verified=1"
        ).get(id));
    }

    function ensureSendAllowed(row,userId){

        if(row.status!=="active")
            fail(409,"Conversation fermee");

        if(!activeUser(userId) ||
           !activeUser(other(row,userId)))
            fail(403,"Compte indisponible");

        if(blocked(userId,other(row,userId)))
            fail(403,"Messagerie bloquee");

        const seller=db.prepare(
            "SELECT id FROM marketplace_sellers "+
            "WHERE id=? AND user_id=? "+
            "AND status='approved'"
        ).get(row.seller_id,row.seller_user_id);

        if(!seller)
            fail(403,"Vendeur indisponible");
    }

    function start(userId,data){

        if(!activeUser(userId))
            fail(403,"Compte indisponible");

        if(!data || typeof data!=="object")
            fail(400,"Demande invalide");

        return db.transaction(()=>{

            let row;
            let context;
            let orderItemId=null;

            if(data.orderItemId!==undefined &&
               data.orderItemId!==null){

                orderItemId=positive(data.orderItemId);

                row=db.prepare(
                    "SELECT p.id AS product_id,p.shop_id,"+
                    "v.id AS seller_id,v.user_id AS seller_user_id "+
                    "FROM marketplace_order_items i "+
                    "JOIN marketplace_orders o ON o.id=i.order_id "+
                    "JOIN marketplace_products p ON p.id=i.product_id "+
                    "JOIN marketplace_shops s ON s.id=p.shop_id "+
                    "JOIN marketplace_sellers v ON v.id=i.seller_id "+
                    "WHERE i.id=? AND o.user_id=? "+
                    "AND s.seller_id=v.id "+
                    "AND v.status='approved'"
                ).get(orderItemId,userId);

                context="order:"+orderItemId;

            }else{

                const productId=positive(data.productId);

                row=db.prepare(
                    "SELECT p.id AS product_id,p.shop_id,"+
                    "v.id AS seller_id,v.user_id AS seller_user_id "+
                    "FROM marketplace_products p "+
                    "JOIN marketplace_shops s ON s.id=p.shop_id "+
                    "JOIN marketplace_sellers v ON v.id=s.seller_id "+
                    "WHERE p.id=? AND p.status='approved' "+
                    "AND s.status='active' "+
                    "AND v.status='approved'"
                ).get(productId);

                context="product:"+productId;
            }

            if(!row)
                fail(404,"Produit ou commande inaccessible");

            if(row.seller_user_id===userId)
                fail(400,"Conversation avec soi-meme interdite");

            if(!activeUser(row.seller_user_id))
                fail(403,"Vendeur indisponible");

            if(blocked(userId,row.seller_user_id))
                fail(403,"Messagerie bloquee");

            const existing=db.prepare(
                "SELECT id FROM marketplace_conversations "+
                "WHERE buyer_id=? AND seller_id=? "+
                "AND context_key=?"
            ).get(userId,row.seller_id,context);

            if(existing)
                return {id:existing.id,existing:true};

            const count=db.prepare(
                "SELECT COUNT(*) AS n "+
                "FROM marketplace_conversations "+
                "WHERE buyer_id=? "+
                "AND created_at>unixepoch()-86400"
            ).get(userId).n;

            if(count>=30)
                fail(429,"Limite de conversations atteinte");

            const result=db.prepare(
                "INSERT INTO marketplace_conversations "+
                "(buyer_id,seller_id,seller_user_id,shop_id,"+
                "product_id,order_item_id,context_key) "+
                "VALUES (?,?,?,?,?,?,?)"
            ).run(
                userId,row.seller_id,row.seller_user_id,
                row.shop_id,row.product_id,orderItemId,context
            );

            return {
                id:Number(result.lastInsertRowid),
                existing:false
            };

        }).immediate();
    }

    function list(userId,before){

        const cursor=before===undefined
            ? Number.MAX_SAFE_INTEGER
            : positive(before);

        return db.prepare(
            "SELECT c.*,s.name AS shop_name,"+
            "p.name AS product_name,"+
            "(SELECT COUNT(*) FROM marketplace_messages m "+
            "WHERE m.conversation_id=c.id "+
            "AND m.sender_id<>? AND m.hidden=0 "+
            "AND m.id>COALESCE(("+
            "SELECT r.last_message_id "+
            "FROM marketplace_message_reads r "+
            "WHERE r.conversation_id=c.id AND r.user_id=?"+
            "),0)) AS unread "+
            "FROM marketplace_conversations c "+
            "JOIN marketplace_shops s ON s.id=c.shop_id "+
            "LEFT JOIN marketplace_products p ON p.id=c.product_id "+
            "WHERE (c.buyer_id=? OR c.seller_user_id=?) "+
            "AND c.id<? ORDER BY c.id DESC LIMIT 50"
        ).all(userId,userId,userId,userId,cursor);
    }

    function details(userId,id,before){

        const row=access(userId,id);

        const cursor=before===undefined
            ? Number.MAX_SAFE_INTEGER
            : positive(before);

        const messages=db.prepare(
            "SELECT id,conversation_id,sender_id,"+
            "CASE WHEN hidden=1 THEN NULL ELSE body END AS body,"+
            "hidden,created_at "+
            "FROM marketplace_messages "+
            "WHERE conversation_id=? AND id<? "+
            "ORDER BY id DESC LIMIT 50"
        ).all(id,cursor).reverse();

        const read=db.prepare(
            "SELECT last_message_id "+
            "FROM marketplace_message_reads "+
            "WHERE conversation_id=? AND user_id=?"
        ).get(id,other(row,userId));

        return {
            conversation:row,
            messages,
            currentUserId:userId,
            otherLastRead:read?.last_message_id||0,
            blocked:blocked(userId,other(row,userId)),
            nextBefore:messages.length===50
                ? messages[0].id : null
        };
    }

    function send(userId,id,data){

        const body=clean(data?.body,2000);
        const key=clean(data?.clientKey,80);

        if(!/^[a-zA-Z0-9_-]{16,80}$/.test(key))
            fail(400,"Cle de message invalide");

        return db.transaction(()=>{

            const row=access(userId,id);

            ensureSendAllowed(row,userId);

            const previous=db.prepare(
                "SELECT id,body FROM marketplace_messages "+
                "WHERE conversation_id=? AND sender_id=? "+
                "AND client_key=?"
            ).get(id,userId,key);

            if(previous){

                if(previous.body!==body)
                    fail(409,"Cle de message deja utilisee");

                return {id:previous.id,existing:true};
            }

            const recent=db.prepare(
                "SELECT COUNT(*) AS n FROM marketplace_messages "+
                "WHERE sender_id=? "+
                "AND created_at>unixepoch()-60"
            ).get(userId).n;

            if(recent>=20)
                fail(429,"Trop de messages. Patientez.");

            const daily=db.prepare(
                "SELECT COUNT(*) AS n FROM marketplace_messages "+
                "WHERE sender_id=? "+
                "AND created_at>unixepoch()-86400"
            ).get(userId).n;

            if(daily>=500)
                fail(429,"Limite quotidienne atteinte");

            const result=db.prepare(
                "INSERT INTO marketplace_messages "+
                "(conversation_id,sender_id,body,client_key) "+
                "VALUES (?,?,?,?)"
            ).run(id,userId,body,key);

            db.prepare(
                "UPDATE marketplace_conversations "+
                "SET updated_at=unixepoch() WHERE id=?"
            ).run(id);

            db.prepare(
                "INSERT INTO marketplace_notifications "+
                "(user_id,message) VALUES (?,?)"
            ).run(
                other(row,userId),
                "Nouveau message SunuShop - conversation #"+id
            );

            return {
                id:Number(result.lastInsertRowid),
                existing:false
            };

        }).immediate();
    }

    function markRead(userId,id,messageId){

        access(userId,id);
        positive(messageId);

        const found=db.prepare(
            "SELECT id FROM marketplace_messages "+
            "WHERE id=? AND conversation_id=?"
        ).get(messageId,id);

        if(!found)
            fail(404,"Message inaccessible");

        db.prepare(
            "INSERT INTO marketplace_message_reads "+
            "(conversation_id,user_id,last_message_id) "+
            "VALUES (?,?,?) "+
            "ON CONFLICT(conversation_id,user_id) "+
            "DO UPDATE SET last_message_id="+
            "MAX(last_message_id,excluded.last_message_id),"+
            "updated_at=unixepoch()"
        ).run(id,userId,messageId);

        return {updated:true};
    }

    function setBlock(userId,id,enabled){

        const row=access(userId,id);
        const target=other(row,userId);

        if(typeof enabled!=="boolean")
            fail(400,"Choix invalide");

        if(enabled){

            db.prepare(
                "INSERT OR IGNORE INTO marketplace_message_blocks "+
                "(blocker_id,blocked_id) VALUES (?,?)"
            ).run(userId,target);

        }else{

            db.prepare(
                "DELETE FROM marketplace_message_blocks "+
                "WHERE blocker_id=? AND blocked_id=?"
            ).run(userId,target);
        }

        return {blocked:blocked(userId,target)};
    }

    function report(userId,id,messageId,reason){

        access(userId,id);
        positive(messageId);

        const text=clean(reason,500);

        return db.transaction(()=>{

            const msg=db.prepare(
                "SELECT id,sender_id FROM marketplace_messages "+
                "WHERE id=? AND conversation_id=?"
            ).get(messageId,id);

            if(!msg || msg.sender_id===userId)
                fail(404,"Message non signalable");

            const previous=db.prepare(
                "SELECT id FROM marketplace_message_reports "+
                "WHERE message_id=? AND reporter_id=?"
            ).get(messageId,userId);

            if(previous)
                fail(409,"Message deja signale");

            const count=db.prepare(
                "SELECT COUNT(*) AS n "+
                "FROM marketplace_message_reports "+
                "WHERE reporter_id=? "+
                "AND created_at>unixepoch()-86400"
            ).get(userId).n;

            if(count>=20)
                fail(429,"Limite de signalements atteinte");

            const result=db.prepare(
                "INSERT INTO marketplace_message_reports "+
                "(message_id,reporter_id,reason) VALUES (?,?,?)"
            ).run(messageId,userId,text);

            return {
                id:Number(result.lastInsertRowid),
                status:"pending"
            };

        }).immediate();
    }

    function adminReports(){

        return db.prepare(
            "SELECT r.*,m.body AS reported_body,"+
            "m.sender_id,m.conversation_id,m.hidden "+
            "FROM marketplace_message_reports r "+
            "JOIN marketplace_messages m ON m.id=r.message_id "+
            "WHERE r.status='pending' "+
            "ORDER BY r.id ASC LIMIT 100"
        ).all();
    }

    function decide(adminId,id,data){

        positive(id);

        const action=data?.action;
        const reason=clean(data?.reason,500);

        if(!["dismiss","hide"].includes(action))
            fail(400,"Decision invalide");

        return db.transaction(()=>{

            const row=db.prepare(
                "SELECT * FROM marketplace_message_reports "+
                "WHERE id=? AND status='pending'"
            ).get(id);

            if(!row)
                fail(409,"Signalement indisponible");

            if(action==="hide"){

                db.prepare(
                    "UPDATE marketplace_messages "+
                    "SET hidden=1 WHERE id=?"
                ).run(row.message_id);
            }

            const status=action==="hide"
                ? "resolved" : "dismissed";

            db.prepare(
                "UPDATE marketplace_message_reports "+
                "SET status=?,admin_id=?,decision_reason=?,"+
                "decided_at=unixepoch() WHERE id=?"
            ).run(status,adminId,reason,id);

            db.prepare(
                "INSERT INTO marketplace_audit_logs "+
                "(user_id,action,target_type,target_id) "+
                "VALUES (?,?,?,?)"
            ).run(
                adminId,
                "MESSAGE_REPORT_"+action.toUpperCase(),
                "message_report",
                id
            );

            return {id,status};

        }).immediate();
    }

    return {
        start,list,details,send,markRead,
        setBlock,report,adminReports,decide
    };
};
