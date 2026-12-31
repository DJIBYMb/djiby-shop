
"use strict";

module.exports=function createModeration(db){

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

    function list(status,before){

        if(!["pending","resolved","dismissed","all"].includes(status))
            fail(400,"Statut invalide");

        const cursor=before===undefined
            ? Number.MAX_SAFE_INTEGER
            : positive(before);

        return db.prepare(
            "SELECT r.id,r.message_id,r.reporter_id,"+
            "r.reason,r.status,r.created_at,"+
            "r.admin_id,r.decision_reason,r.decided_at,"+
            "m.sender_id,m.conversation_id,m.hidden,"+
            "m.body AS reported_body,"+
            "u.first_name AS sender_first_name,"+
            "u.last_name AS sender_last_name,"+
            "v.first_name AS reporter_first_name,"+
            "v.last_name AS reporter_last_name,"+
            "i.id AS image_id,i.mime_type,i.size "+
            "FROM marketplace_message_reports r "+
            "JOIN marketplace_messages m ON m.id=r.message_id "+
            "JOIN marketplace_users u ON u.id=m.sender_id "+
            "JOIN marketplace_users v ON v.id=r.reporter_id "+
            "LEFT JOIN marketplace_message_images i "+
            "ON i.message_id=m.id "+
            "WHERE (?='all' OR r.status=?) "+
            "AND r.id<? ORDER BY r.id DESC LIMIT 50"
        ).all(status,status,cursor);
    }

    function summary(){

        const result={
            pending:0,
            resolved:0,
            dismissed:0,
            total:0
        };

        const rows=db.prepare(
            "SELECT status,COUNT(*) AS n "+
            "FROM marketplace_message_reports "+
            "GROUP BY status"
        ).all();

        for(const row of rows){

            result[row.status]=row.n;
            result.total+=row.n;
        }

        return result;
    }

    function photo(adminId,reportId){

        positive(adminId);
        positive(reportId);

        return db.transaction(()=>{

            const image=db.prepare(
                "SELECT i.content,i.mime_type,i.size "+
                "FROM marketplace_message_reports r "+
                "JOIN marketplace_message_images i "+
                "ON i.message_id=r.message_id "+
                "WHERE r.id=?"
            ).get(reportId);

            if(!image)
                fail(404,"Photo signalee introuvable");

            db.prepare(
                "INSERT INTO marketplace_audit_logs "+
                "(user_id,action,target_type,target_id) "+
                "VALUES (?,?,?,?)"
            ).run(
                adminId,
                "MESSAGE_REPORT_IMAGE_VIEW",
                "message_report",
                reportId
            );

            return image;

        }).immediate();
    }

    return {list,summary,photo};
};
