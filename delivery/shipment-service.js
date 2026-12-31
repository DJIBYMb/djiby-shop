"use strict";

function failure(message,status=409){

    const error=new Error(message);

    error.status=status;

    throw error;

}

function cleanText(value,max){

    if(typeof value!=="string")
        failure("Information invalide",400);

    const result=value.trim();

    if(!result ||
       result.length>max ||
       /[\u0000-\u001f\u007f]/.test(result)){

        failure("Information invalide",400);

    }

    return result;

}

module.exports=function createShipmentService(db){

    function notify(userId,message){

        db.prepare(`
            INSERT INTO marketplace_notifications
            (user_id,message)
            VALUES (?,?)
        `).run(userId,message);

    }

    function audit(userId,action,id){

        db.prepare(`
            INSERT INTO marketplace_audit_logs
            (user_id,action,target_type,target_id)
            VALUES (?,?,'shipment',?)
        `).run(userId,action,id);

    }

    function getForSeller(sellerId,id){

        return db.prepare(`
            SELECT sh.*,o.user_id AS buyer_id,
                   v.user_id AS seller_user_id
            FROM marketplace_shipments sh
            JOIN marketplace_orders o
                ON o.id=sh.order_id
            JOIN marketplace_sellers v
                ON v.id=sh.seller_id
            JOIN marketplace_users u
                ON u.id=v.user_id
            WHERE sh.id=?
            AND sh.seller_id=?
            AND v.status='approved'
            AND u.status='active'
        `).get(id,sellerId);

    }

    function getForBuyer(userId,id){

        return db.prepare(`
            SELECT sh.*,o.user_id AS buyer_id,
                   v.user_id AS seller_user_id
            FROM marketplace_shipments sh
            JOIN marketplace_orders o
                ON o.id=sh.order_id
            JOIN marketplace_sellers v
                ON v.id=sh.seller_id
            WHERE sh.id=? AND o.user_id=?
        `).get(id,userId);

    }

    function history(id){

        return db.prepare(`
            SELECT id,status,created_at
            FROM marketplace_delivery_history
            WHERE shipment_id=?
            ORDER BY id ASC
        `).all(id);

    }

    function items(id){

        return db.prepare(`
            SELECT i.id,i.product_id,
                   i.quantity,i.unit_price,
                   i.fulfillment,
                   i.tracking_number,
                   p.name
            FROM marketplace_shipment_items si
            JOIN marketplace_order_items i
                ON i.id=si.order_item_id
            JOIN marketplace_products p
                ON p.id=i.product_id
            WHERE si.shipment_id=?
            ORDER BY i.id
        `).all(id);

    }

    function details(shipment){

        return {

            id:shipment.id,
            orderId:shipment.order_id,
            shopId:shipment.shop_id,
            currency:shipment.currency,
            shippingFee:shipment.shipping_fee,
            status:shipment.status,
            carrier:shipment.carrier,
            trackingNumber:shipment.tracking_number,
            minDays:shipment.min_days,
            maxDays:shipment.max_days,
            createdAt:shipment.created_at,

            address:JSON.parse(
                shipment.address_snapshot
            ),

            items:items(shipment.id),

            history:history(shipment.id)

        };

    }

    function buyerDetails(userId,id){

        const shipment=getForBuyer(userId,id);

        return shipment
            ? details(shipment)
            : null;

    }

    function sellerDetails(sellerId,id){

        const shipment=getForSeller(sellerId,id);

        return shipment
            ? details(shipment)
            : null;

    }

    function changeStatus(shipment,next,carrier,tracking){

        const changed=db.prepare(`
            UPDATE marketplace_shipments
            SET status=?,
                carrier=?,
                tracking_number=?
            WHERE id=? AND status=?
        `).run(
            next,
            carrier,
            tracking,
            shipment.id,
            shipment.status
        );

        if(changed.changes!==1)
            failure("Expedition deja modifiee");

        const count=db.prepare(`
            SELECT COUNT(*) AS n
            FROM marketplace_shipment_items
            WHERE shipment_id=?
        `).get(shipment.id).n;

        if(count<1)
            failure("Colis sans article");

        const updated=db.prepare(`
            UPDATE marketplace_order_items
            SET fulfillment=?,
                tracking_number=?
            WHERE fulfillment=?
            AND id IN (
                SELECT order_item_id
                FROM marketplace_shipment_items
                WHERE shipment_id=?
            )
        `).run(
            next,
            tracking,
            shipment.status,
            shipment.id
        );

        if(updated.changes!==count)
            failure("Articles du colis incoherents");

        db.prepare(`
            INSERT INTO marketplace_delivery_history
            (shipment_id,status)
            VALUES (?,?)
        `).run(shipment.id,next);

    }

    function sellerUpdate(sellerId,id,data){

        return db.transaction(()=>{

            const shipment=getForSeller(
                sellerId,id
            );

            if(!shipment)
                failure("Colis inaccessible",404);

            if(db.prepare("SELECT 1 FROM marketplace_pickup_orders WHERE shipment_id=?").get(id)) failure("Utiliser le retrait en boutique");
            const transitions={

                pending:"preparing",

                preparing:"shipped"

            };

            const next=data.status;

            if(!transitions[shipment.status] ||
               transitions[shipment.status]!==next){

                failure("Transition interdite");

            }

            let carrier=null;
            let tracking=null;

            if(next==="shipped"){

                carrier=cleanText(
                    data.carrier,100
                );

                tracking=cleanText(
                    data.trackingNumber,100
                );

            }

            changeStatus(
                shipment,next,carrier,tracking
            );

            notify(

                shipment.buyer_id,

                next==="preparing"

                    ? "Votre colis est en preparation"

                    : "Votre colis a ete expedie"

            );

            audit(
                shipment.seller_user_id,
                "SHIPMENT_"+next.toUpperCase(),
                id
            );

            return {

                ok:true,
                status:next

            };

        }).immediate();

    }

    function confirmDelivery(userId,id){

        return db.transaction(()=>{

            const shipment=getForBuyer(
                userId,id
            );

            if(!shipment)
                failure("Colis inaccessible",404);

            if(db.prepare("SELECT 1 FROM marketplace_pickup_orders WHERE shipment_id=?").get(id)) failure("Utiliser le retrait en boutique");
            if(shipment.status!=="shipped")
                failure("Colis non expedie");

            changeStatus(

                shipment,

                "delivered",

                shipment.carrier,

                shipment.tracking_number

            );

            notify(

                shipment.seller_user_id,

                "Reception du colis confirmee par le client"

            );

            audit(
                userId,
                "SHIPMENT_DELIVERED",
                id
            );

            /* SUNUSHOP_FINAL_34B */

            const stripeTable = db.prepare(`
                SELECT name
                FROM sqlite_master
                WHERE type='table'
                AND name='sunushop_stripe_test_sessions'
            `).get();

            if (stripeTable) {

                const stripeOrder = db.prepare(`
                    SELECT order_id
                    FROM sunushop_stripe_test_sessions
                    WHERE order_id=?
                    AND environment='test'
                    AND status='paid'
                `).get(shipment.order_id);

                if (stripeOrder) {

                    require("../payments/stripe-test-delivery-automation")
                        .createDeliveryAutomation(db)
                        .reconcileOrder(shipment.order_id);
                }
            }

            return {

                ok:true,

                status:"delivered"

            };

        }).immediate();

    }

    function adminList(limit=100,before=null){

        if(!Number.isSafeInteger(limit) ||
           limit<1 || limit>200){

            failure("Limite invalide",400);

        }

        if(before!==null &&
           (!Number.isSafeInteger(before) ||
            before<1)){

            failure("Pagination invalide",400);

        }

        const rows=db.prepare(`
            SELECT sh.id,sh.order_id,
                   sh.shop_id,sh.seller_id,
                   sh.currency,sh.shipping_fee,
                   sh.status,sh.carrier,
                   sh.tracking_number,
                   sh.min_days,sh.max_days,
                   sh.created_at,
                   s.name AS shop_name, EXISTS(SELECT 1 FROM marketplace_pickup_orders p WHERE p.shipment_id=sh.id) AS is_pickup
            FROM marketplace_shipments sh
            JOIN marketplace_shops s
                ON s.id=sh.shop_id
            WHERE (? IS NULL OR sh.id<?)
            ORDER BY sh.id DESC
            LIMIT ?
        `).all(before,before,limit+1);

        const more=rows.length>limit;

        if(more) rows.pop();

        return {

            shipments:rows,

            nextBefore:more
                ? rows[rows.length-1].id
                : null

        };

    }

    return {

        buyerDetails,

        sellerDetails,

        sellerUpdate,

        confirmDelivery,

        adminList

    };

};
