
"use strict";

const crypto=require("node:crypto");
const {isClaimHeld}=require("../finance/financial-hold");

function createAdvancedClaimService(db){

    const categories=[
        "not_received",
        "damaged",
        "not_conforming",
        "incomplete",
        "wrong_product",
        "other"
    ];

    const active=[
        "pending",
        "seller_replied",
        "escalated"
    ];

    function fail(error){
        return {error};
    }

    function validText(value,max){
        return typeof value==="string" &&
            value.trim().length>=3 &&
            value.trim().length<=max;
    }

    function access(id,userId,role){

        if(!Number.isSafeInteger(id)||id<1)
            return null;

        if(!["buyer","seller","admin"].includes(role))
            return null;

        const claim=db.prepare(`
            SELECT c.*,s.user_id AS seller_user_id
            FROM marketplace_claims c
            JOIN marketplace_sellers s ON s.id=c.seller_id
            WHERE c.id=?
        `).get(id);

        if(!claim) return null;

        if(role==="buyer" && claim.buyer_id!==userId)
            return null;

        if(role==="seller" && claim.seller_user_id!==userId)
            return null;

        return claim;
    }

    function history(id,userId,action){

        db.prepare(`
            INSERT INTO marketplace_claim_history
            (claim_id,user_id,action)
            VALUES (?,?,?)
        `).run(id,userId,action);
    }

    function notify(userId,message){

        db.prepare(`
            INSERT INTO marketplace_notifications
            (user_id,message)
            VALUES (?,?)
        `).run(userId,message);
    }

    function notifyParties(claim,message){

        for(const userId of new Set([
            claim.buyer_id,
            claim.seller_user_id
        ])){
            notify(userId,message);
        }
    }

    function setCategory(id,userId,category){

        if(!categories.includes(category))
            return fail("INVALID_CATEGORY");

        return db.transaction(()=>{

            const claim=access(id,userId,"buyer");

            if(!claim) return fail("NOT_FOUND");

            if(claim.status!=="pending")
                return fail("CLAIM_NOT_EDITABLE");

            db.prepare(`
                INSERT INTO marketplace_claim_categories
                (claim_id,category)
                VALUES (?,?)
                ON CONFLICT(claim_id)
                DO UPDATE SET category=excluded.category
            `).run(id,category);

            history(id,userId,"category_updated");

            return {ok:true,category};

        }).immediate();
    }

    function imageType(buffer){

        if(!Buffer.isBuffer(buffer))
            return null;

        if(buffer.length<12 || buffer.length>5*1024*1024)
            return null;

        const png=Buffer.from([
            137,80,78,71,13,10,26,10
        ]);

        if(buffer.subarray(0,8).equals(png))
            return "image/png";

        if(buffer[0]===255 &&
           buffer[1]===216 &&
           buffer[2]===255 &&
           buffer[buffer.length-2]===255 &&
           buffer[buffer.length-1]===217)
            return "image/jpeg";

        return null;
    }

    function addEvidence(id,userId,role,buffer){

        const mime=imageType(buffer);

        if(!mime)
            return fail("INVALID_IMAGE");

        return db.transaction(()=>{

            const claim=access(id,userId,role);

            if(!claim) return fail("NOT_FOUND");

            if(!active.includes(claim.status))
                return fail("CLAIM_CLOSED");

            const count=db.prepare(`
                SELECT COUNT(*) AS n
                FROM marketplace_claim_evidence
                WHERE claim_id=?
            `).get(id).n;

            if(count>=10)
                return fail("EVIDENCE_LIMIT");

            const hash=crypto.createHash("sha256")
                .update(buffer).digest("hex");

            const existing=db.prepare(`
                SELECT id
                FROM marketplace_claim_evidence
                WHERE claim_id=? AND sha256=?
            `).get(id,hash);

            if(existing)
                return fail("EVIDENCE_ALREADY_EXISTS");

            const result=db.prepare(`
                INSERT INTO marketplace_claim_evidence
                (
                    claim_id,user_id,role,mime_type,
                    size,sha256,content
                )
                VALUES (?,?,?,?,?,?,?)
            `).run(
                id,userId,role,mime,
                buffer.length,hash,buffer
            );

            history(id,userId,"evidence_added");

            notifyParties(
                claim,
                "Nouvelle preuve reclamation #"+id
            );

            return {
                id:Number(result.lastInsertRowid),
                mimeType:mime,
                size:buffer.length
            };

        }).immediate();
    }

    function getEvidence(id,evidenceId,userId,role){

        if(!access(id,userId,role))
            return null;

        return db.prepare(`
            SELECT mime_type,content,size
            FROM marketplace_claim_evidence
            WHERE id=? AND claim_id=?
        `).get(evidenceId,id);
    }

    function details(id,userId,role){

        const claim=access(id,userId,role);

        if(!claim) return fail("NOT_FOUND");

        return {

            claimId:id,

            category:db.prepare(`
                SELECT category
                FROM marketplace_claim_categories
                WHERE claim_id=?
            `).get(id)?.category || null,

            evidence:db.prepare(`
                SELECT id,role,mime_type,size,created_at
                FROM marketplace_claim_evidence
                WHERE claim_id=?
                ORDER BY id
            `).all(id),

            reopening:db.prepare(`
                SELECT id,reason,status,decision_reason,
                       created_at,decided_at
                FROM marketplace_claim_reopenings
                WHERE claim_id=?
            `).get(id) || null,

            financialHold:isClaimHeld(db,id),

            simulated:true
        };
    }

    function adminMessage(id,adminId,message){

        if(!validText(message,3000))
            return fail("INVALID_MESSAGE");

        return db.transaction(()=>{

            const claim=access(id,adminId,"admin");

            if(!claim) return fail("NOT_FOUND");

            if(!active.includes(claim.status))
                return fail("CLAIM_CLOSED");

            db.prepare(`
                INSERT INTO marketplace_claim_messages
                (claim_id,user_id,role,message)
                VALUES (?,?,'admin',?)
            `).run(id,adminId,message.trim());

            db.prepare(`
                UPDATE marketplace_claims
                SET status='escalated',
                    updated_at=unixepoch()
                WHERE id=?
            `).run(id);

            history(id,adminId,"admin_mediation");

            notifyParties(
                claim,
                "Intervention administrative #"+id
            );

            return {ok:true,status:"escalated"};

        }).immediate();
    }

    function requestReopening(id,userId,reason){

        if(!validText(reason,2000))
            return fail("INVALID_REASON");

        return db.transaction(()=>{

            const claim=access(id,userId,"buyer");

            if(!claim) return fail("NOT_FOUND");

            if(claim.status!=="rejected")
                return fail("REOPENING_NOT_ALLOWED");

            const now=Math.floor(Date.now()/1000);

            if(now-claim.updated_at>7*86400)
                return fail("REOPENING_EXPIRED");

            const previous=db.prepare(`
                SELECT id FROM marketplace_claim_reopenings
                WHERE claim_id=?
            `).get(id);

            if(previous)
                return fail("REOPENING_ALREADY_REQUESTED");

            const other=db.prepare(`
                SELECT id FROM marketplace_claims
                WHERE order_item_id=? AND id<>?
                AND status IN (
                    'pending','seller_replied',
                    'escalated','approved'
                )
            `).get(claim.order_item_id,id);

            if(other)
                return fail("CLAIM_ALREADY_EXISTS");

            db.prepare(`
                INSERT INTO marketplace_claim_reopenings
                (claim_id,user_id,reason)
                VALUES (?,?,?)
            `).run(id,userId,reason.trim());

            // Retablir immediatement le blocage financier.
            db.prepare(`
                UPDATE marketplace_claims
                SET status='escalated',
                    updated_at=unixepoch()
                WHERE id=?
            `).run(id);

            history(id,userId,"reopening_requested");

            notifyParties(
                claim,
                "Demande de reouverture #"+id
            );

            return {ok:true,status:"pending"};

        }).immediate();
    }

    function decideReopening(id,adminId,data){

        if(!data ||
           !["approved","rejected"].includes(data.status) ||
           !validText(data.reason,2000))
            return fail("INVALID_DECISION");

        return db.transaction(()=>{

            const claim=access(id,adminId,"admin");

            if(!claim) return fail("NOT_FOUND");

            const reopening=db.prepare(`
                SELECT * FROM marketplace_claim_reopenings
                WHERE claim_id=? AND status='pending'
            `).get(id);

            if(!reopening || claim.status!=="escalated")
                return fail("REOPENING_NOT_PENDING");

            db.prepare(`
                UPDATE marketplace_claim_reopenings
                SET status=?,admin_id=?,
                    decision_reason=?,
                    decided_at=unixepoch()
                WHERE id=?
            `).run(
                data.status,
                adminId,
                data.reason.trim(),
                reopening.id
            );

            if(data.status==="rejected"){

                db.prepare(`
                    UPDATE marketplace_claims
                    SET status='rejected',
                        updated_at=unixepoch()
                    WHERE id=?
                `).run(id);
            }

            history(
                id,adminId,
                "reopening_"+data.status
            );

            notifyParties(
                claim,
                "Decision sur la reouverture #"+id
            );

            return {
                ok:true,
                status:data.status,
                financialExecution:false
            };

        }).immediate();
    }

    function dashboard(){

        return {

            statuses:db.prepare(`
                SELECT status,COUNT(*) AS total
                FROM marketplace_claims
                GROUP BY status
            `).all(),

            categories:db.prepare(`
                SELECT category,COUNT(*) AS total
                FROM marketplace_claim_categories
                GROUP BY category
            `).all(),

            pendingReopenings:db.prepare(`
                SELECT COUNT(*) AS total
                FROM marketplace_claim_reopenings
                WHERE status='pending'
            `).get().total,

            evidenceCount:db.prepare(`
                SELECT COUNT(*) AS total
                FROM marketplace_claim_evidence
            `).get().total,

            simulated:true
        };
    }

    return {
        setCategory,
        addEvidence,
        getEvidence,
        details,
        adminMessage,
        requestReopening,
        decideReopening,
        dashboard
    };
}

module.exports={createAdvancedClaimService};

/* SUNUSHOP_FINANCE_26IB */
