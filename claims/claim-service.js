
"use strict";

function createClaimService(db) {

    function fail(code) {
        return {error:code};
    }

    function validText(value,max) {
        return typeof value === "string" &&
            value.trim().length >= 3 &&
            value.trim().length <= max;
    }

    function notify(userId,message) {
        db.prepare(
            "INSERT INTO marketplace_notifications(user_id,message) VALUES (?,?)"
        ).run(userId,message);
    }

    function history(claimId,userId,action) {
        db.prepare(
            "INSERT INTO marketplace_claim_history(claim_id,user_id,action) VALUES (?,?,?)"
        ).run(claimId,userId,action);
    }

    function getClaim(id) {
        return db.prepare(`
            SELECT c.*,s.user_id AS seller_user_id
            FROM marketplace_claims c
            JOIN marketplace_sellers s ON s.id=c.seller_id
            WHERE c.id=?
        `).get(id);
    }

    function create(userId,data) {

        if (!data || !Number.isSafeInteger(data.itemId) ||
            data.itemId < 1 ||
            !["cancellation","return","refund","dispute"].includes(data.type) ||
            !validText(data.reason,2000)) {
            return fail("INVALID_CLAIM");
        }

        return db.transaction(() => {

            const item = db.prepare(`
                SELECT i.*,o.user_id,o.currency
                FROM marketplace_order_items i
                JOIN marketplace_orders o ON o.id=i.order_id
                WHERE i.id=? AND o.user_id=?
            `).get(data.itemId,userId);

            if (!item) return fail("NOT_FOUND");

            if (data.type === "cancellation" &&
                !["pending","preparing"].includes(item.fulfillment)) {
                return fail("CANCELLATION_NOT_ALLOWED");
            }

            if (data.type === "return" &&
                item.fulfillment !== "delivered") {
                return fail("RETURN_NOT_ALLOWED");
            }

            const existing = db.prepare(`
                SELECT id FROM marketplace_claims
                WHERE order_item_id=?
                AND status IN (
                    'pending','seller_replied','escalated','approved'
                )
            `).get(item.id);

            if (existing) return fail("CLAIM_ALREADY_EXISTS");

            const result = db.prepare(`
                INSERT INTO marketplace_claims(
                    order_item_id,buyer_id,seller_id,type,reason
                ) VALUES (?,?,?,?,?)
            `).run(
                item.id,userId,item.seller_id,
                data.type,data.reason.trim()
            );

            const id = Number(result.lastInsertRowid);
            const claim = getClaim(id);

            history(id,userId,"created");

            notify(
                claim.seller_user_id,
                "Nouvelle reclamation #" + id
            );

            return {id,status:"pending",simulated:true};

        }).immediate();
    }

    function list(userId,role) {

        const condition = role === "buyer"
            ? "c.buyer_id=?"
            : "s.user_id=?";

        return db.prepare(`
            SELECT c.*,p.name AS product_name
            FROM marketplace_claims c
            JOIN marketplace_sellers s ON s.id=c.seller_id
            JOIN marketplace_order_items i ON i.id=c.order_item_id
            JOIN marketplace_products p ON p.id=i.product_id
            WHERE ${condition}
            ORDER BY c.id DESC LIMIT 200
        `).all(userId);
    }

    function details(id,userId,role) {

        const claim = getClaim(id);

        if (!claim) return fail("NOT_FOUND");

        if (role === "buyer" && claim.buyer_id !== userId)
            return fail("NOT_FOUND");

        if (role === "seller" && claim.seller_user_id !== userId)
            return fail("NOT_FOUND");

        return {
            claim,
            messages:db.prepare(
                "SELECT * FROM marketplace_claim_messages WHERE claim_id=? ORDER BY id"
            ).all(id),
            history:db.prepare(
                "SELECT * FROM marketplace_claim_history WHERE claim_id=? ORDER BY id"
            ).all(id)
        };
    }

    function reply(id,userId,role,message) {

        if (!validText(message,3000))
            return fail("INVALID_MESSAGE");

        return db.transaction(() => {

            const result = details(id,userId,role);

            if (result.error) return result;

            const claim = result.claim;

            if (!["pending","seller_replied","escalated"]
                .includes(claim.status)) {
                return fail("CLAIM_CLOSED");
            }

            db.prepare(`
                INSERT INTO marketplace_claim_messages(
                    claim_id,user_id,role,message
                ) VALUES (?,?,?,?)
            `).run(id,userId,role,message.trim());

            if (role === "seller" && claim.status === "pending") {
                db.prepare(`
                    UPDATE marketplace_claims
                    SET status='seller_replied',
                        updated_at=unixepoch()
                    WHERE id=?
                `).run(id);
            }

            history(id,userId,role+"_message");

            if (role === "seller") {
                notify(claim.buyer_id,"Reponse a votre reclamation #"+id);
            } else {
                notify(claim.seller_user_id,"Nouveau message reclamation #"+id);
            }

            return {ok:true};

        }).immediate();
    }

    function escalate(id,userId) {

        return db.transaction(() => {

            const claim = getClaim(id);

            if (!claim || claim.buyer_id !== userId)
                return fail("NOT_FOUND");

            if (!["pending","seller_replied"].includes(claim.status))
                return fail("INVALID_STATUS");

            db.prepare(`
                UPDATE marketplace_claims
                SET status='escalated',updated_at=unixepoch()
                WHERE id=?
            `).run(id);

            history(id,userId,"escalated");

            notify(claim.seller_user_id,
                "Reclamation transmise a l'administration #"+id);

            return {ok:true,status:"escalated"};

        }).immediate();
    }

    function adminList(before) {

        const cursor = Number.isSafeInteger(before) && before > 0
            ? before : Number.MAX_SAFE_INTEGER;

        return db.prepare(`
            SELECT c.*,p.name AS product_name
            FROM marketplace_claims c
            JOIN marketplace_order_items i ON i.id=c.order_item_id
            JOIN marketplace_products p ON p.id=i.product_id
            WHERE c.id < ?
            ORDER BY c.id DESC LIMIT 100
        `).all(cursor);
    }

    function decide(id,adminId,data) {

        if (!data ||
            !["approved","rejected"].includes(data.status) ||
            !validText(data.reason,2000)) {
            return fail("INVALID_DECISION");
        }

        return db.transaction(() => {

            const claim = getClaim(id);

            if (!claim) return fail("NOT_FOUND");

            // SUNUSHOP_CLAIMS_26C
            const reopeningTable=db.prepare(
                "SELECT name FROM sqlite_master WHERE type='table' AND name='marketplace_claim_reopenings'"
            ).get();

            if(reopeningTable){

                const pendingReopening=db.prepare(
                    "SELECT id FROM marketplace_claim_reopenings WHERE claim_id=? AND status='pending'"
                ).get(id);

                if(pendingReopening)
                    return fail("REOPENING_DECISION_REQUIRED");
            }
        

            if (!["pending","seller_replied","escalated"]
                .includes(claim.status)) {
                return fail("ALREADY_DECIDED");
            }

            if (data.status === "approved" &&
                claim.type === "cancellation") {

                const item = db.prepare(
                    "SELECT fulfillment FROM marketplace_order_items WHERE id=?"
                ).get(claim.order_item_id);

                if (!item ||
                    !["pending","preparing"].includes(item.fulfillment)) {
                    return fail("CANCELLATION_NOT_ALLOWED");
                }
            }

            db.prepare(`
                UPDATE marketplace_claims
                SET status=?,updated_at=unixepoch()
                WHERE id=?
            `).run(data.status,id);

            db.prepare(`
                INSERT INTO marketplace_claim_messages(
                    claim_id,user_id,role,message
                ) VALUES (?,?,'admin',?)
            `).run(id,adminId,data.reason.trim());

            history(id,adminId,"decision_"+data.status);

            notify(claim.buyer_id,
                "Decision concernant votre reclamation #"+id);

            notify(claim.seller_user_id,
                "Decision administrative reclamation #"+id);

            return {
                ok:true,
                status:data.status,
                financialExecution:false,
                simulated:true
            };

        }).immediate();
    }

    function prepareRefund(id,adminId) {

        return db.transaction(() => {

            const claim = getClaim(id);

            if (!claim) return fail("NOT_FOUND");

            if (claim.status !== "approved" ||
                claim.type !== "refund") {
                return fail("REFUND_NOT_AUTHORIZED");
            }

            const item = db.prepare(`
                SELECT i.*,o.currency
                FROM marketplace_order_items i
                JOIN marketplace_orders o ON o.id=i.order_id
                WHERE i.id=?
            `).get(claim.order_item_id);

            if (!item) return fail("NOT_FOUND");

            const existing = db.prepare(`
                SELECT id FROM marketplace_refund_requests
                WHERE order_item_id=?
            `).get(item.id);

            if (existing) return fail("REFUND_ALREADY_EXISTS");

            const amount = item.unit_price * item.quantity;

            if (!Number.isSafeInteger(amount) || amount <= 0)
                return fail("INVALID_AMOUNT");

            const result = db.prepare(`
                INSERT INTO marketplace_refund_requests(
                    claim_id,order_item_id,amount,currency
                ) VALUES (?,?,?,?)
            `).run(id,item.id,amount,item.currency);

            history(id,adminId,"refund_simulation_prepared");

            return {
                id:Number(result.lastInsertRowid),
                amount,
                currency:item.currency,
                status:"simulation_pending",
                simulated:true
            };

        }).immediate();
    }

    return {
        create,list,details,reply,
        escalate,adminList,decide,prepareRefund
    };
}

module.exports = {createClaimService};
