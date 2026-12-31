"use strict";

const security = require("./pickup-security");

function failure(message,status=409){

    const error = new Error(message);

    error.status = status;

    throw error;
}

module.exports = function createPickupService(db,secret){

    function history(id,status){

        db.prepare(`
            INSERT INTO marketplace_pickup_history
            (pickup_id,status)
            VALUES (?,?)
        `).run(id,status);
    }

    function notify(userId,message){

        db.prepare(`
            INSERT INTO marketplace_notifications
            (user_id,message)
            VALUES (?,?)
        `).run(userId,message);
    }

    function sellerPickup(sellerId,id){

        return db.prepare(`
            SELECT p.*,v.user_id AS seller_user_id

            FROM marketplace_pickup_orders p

            JOIN marketplace_sellers v
                ON v.id=p.seller_id

            JOIN marketplace_users u
                ON u.id=v.user_id

            WHERE p.id=?
                AND p.seller_id=?
                AND v.status='approved'
                AND u.status='active'
        `).get(id,sellerId);
    }

    function buyerPickup(userId,id){

        return db.prepare(`
            SELECT *
            FROM marketplace_pickup_orders
            WHERE id=? AND buyer_id=?
        `).get(id,userId);
    }

    function sync(pickup,from,to){
        const changed=db.prepare("UPDATE marketplace_shipments SET status=? WHERE id=? AND status=?").run(to,pickup.shipment_id,from);
        if(changed.changes!==1) failure("Statut colis incoherent");
        const count=db.prepare("SELECT count(*) AS n FROM marketplace_shipment_items WHERE shipment_id=?").get(pickup.shipment_id).n;
        const items=db.prepare("UPDATE marketplace_order_items SET fulfillment=? WHERE fulfillment=? AND id IN (SELECT order_item_id FROM marketplace_shipment_items WHERE shipment_id=?)").run(to,from,pickup.shipment_id);
        if(!count || items.changes!==count) failure("Articles incoherents");
        db.prepare("INSERT INTO marketplace_delivery_history (shipment_id,status) VALUES (?,?)").run(pickup.shipment_id,to);
    }
    function prepare(sellerId,id){

        return db.transaction(()=>{

            const pickup = sellerPickup(sellerId,id);

            if(!pickup){
                failure("Retrait inaccessible",404);
            }

            if(pickup.status !== "pending"){
                failure("Transition interdite");
            }

            db.prepare(`
                UPDATE marketplace_pickup_orders
                SET status='preparing'
                WHERE id=?
            `).run(id);

            sync(pickup,"pending","preparing");
            history(id,"preparing");

            notify(
                pickup.buyer_id,
                "Votre commande est en preparation."
            );

            return {ok:true,status:"preparing"};

        }).immediate();
    }

    function ready(sellerId,id){

        return db.transaction(()=>{

            const pickup = sellerPickup(sellerId,id);

            if(!pickup){
                failure("Retrait inaccessible",404);
            }

            if(pickup.status !== "preparing"){
                failure("Transition interdite");
            }

            db.prepare(`
                UPDATE marketplace_pickup_orders
                SET status='ready',
                    ready_at=unixepoch()
                WHERE id=?
            `).run(id);

            history(id,"ready");

            notify(
                pickup.buyer_id,
                "Votre commande est prete. Consultez votre espace retrait."
            );

            return {ok:true,status:"ready"};

        }).immediate();
    }

    function issueCode(userId,id){

        return db.transaction(()=>{

            const pickup = buyerPickup(userId,id);

            if(!pickup){
                failure("Retrait inaccessible",404);
            }

            if(pickup.status !== "ready"){
                failure("Commande non disponible");
            }

            const now = Math.floor(Date.now()/1000);

            if(pickup.locked_until > now){
                failure("Retrait temporairement bloque",429);
            }


            // Le client authentifie peut remplacer son code.
            // Le blocage de securite reste applicable.
            // Les anciens codes deviennent invalides.


            const credential =
                security.createCredential(secret);

            db.prepare(`
                UPDATE marketplace_pickup_orders
                SET code_hash=?,
                    code_salt=?,
                    attempts=attempts,
                    locked_until=locked_until
                WHERE id=?
            `).run(
                credential.hash,
                credential.salt,
                id
            );

            return {
                code:credential.code,
                status:"ready"
            };

        }).immediate();
    }

    function collect(sellerId,id,code){

        return db.transaction(()=>{

            const pickup = sellerPickup(sellerId,id);

            if(!pickup){
                failure("Retrait inaccessible",404);
            }

            if(pickup.status !== "ready"){
                failure("Retrait non disponible");
            }

            const now = Math.floor(Date.now()/1000);

            if(pickup.locked_until > now){

                return {
                    error:"PICKUP_LOCKED",
                    statusCode:429
                };
            }

            if(!pickup.code_hash){

                return {
                    error:"CODE_NOT_GENERATED",
                    statusCode:409
                };
            }

            const valid = security.verifyCode(
                code,
                pickup.code_salt,
                pickup.code_hash,
                secret
            );

            if(!valid){

                const attempts =
                    pickup.locked_until &&
                    pickup.locked_until <= now
                        ? 1
                        : pickup.attempts+1;

                db.prepare(`
                    UPDATE marketplace_pickup_orders
                    SET attempts=?,
                        locked_until=?
                    WHERE id=?
                `).run(
                    attempts,
                    attempts>=5 ? now+900 : null,
                    id
                );

                return {
                    error:"INVALID_PICKUP_CODE",
                    statusCode:400
                };
            }

            db.prepare(`
                UPDATE marketplace_pickup_orders
                SET status='collected',
                    collected_at=unixepoch(),
                    code_hash=NULL,
                    code_salt=NULL,
                    attempts=0,
                    locked_until=NULL
                WHERE id=?
            `).run(id);

            history(id,"collected");

            notify(
                pickup.buyer_id,
                "Produit remis. Confirmez votre reception."
            );

            return {
                ok:true,
                status:"collected"
            };

        }).immediate();
    }

    function confirm(userId,id){

        return db.transaction(()=>{

            const pickup = buyerPickup(userId,id);

            if(!pickup){
                failure("Retrait inaccessible",404);
            }

            if(pickup.status !== "collected"){
                failure("Remise non validee");
            }

            db.prepare(`
                UPDATE marketplace_pickup_orders
                SET status='confirmed',
                    confirmed_at=unixepoch()
                WHERE id=?
            `).run(id);

            sync(pickup,"preparing","delivered");
            history(id,"confirmed");

            const seller = db.prepare(`
                SELECT user_id
                FROM marketplace_sellers
                WHERE id=?
            `).get(pickup.seller_id);

            notify(
                seller.user_id,
                "Reception du retrait confirmee par le client."
            );

            return {
                ok:true,
                status:"confirmed",
                financialExecution:false
            };

        }).immediate();
    }

    return {
        prepare,
        ready,
        issueCode,
        collect,
        confirm
    };
};
