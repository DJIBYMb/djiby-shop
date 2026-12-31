
"use strict";

const {createPickup} = require("./index");
const loadSecret = require("./pickup-secret");

const {createRequireAdmin} = require(
    "../authentication/middleware/require-admin"
);

function installPickupRoutes(ctx){

    const {
        app,
        db,
        auth,
        approvedSeller,
        route
    } = ctx;

    const pickup = createPickup(db,loadSecret());

    const requireAdmin = createRequireAdmin(db);

    function id(value){

        const n = Number(value);

        if(!Number.isSafeInteger(n) || n<1){

            const error = new Error("Identifiant invalide");
            error.status = 400;
            throw error;
        }

        return n;
    }

    function handle(fn){

        return route(async(req,res)=>{

            try{

                const result = await fn(req,res);

                if(result === null){
                    return res.status(404).json({
                        error:"NOT_FOUND"
                    });
                }

                if(result && result.error){

                    return res.status(
                        result.statusCode || 409
                    ).json({
                        error:result.error
                    });
                }

                return res.json(result);

            }catch(error){

                if([400,403,404,409,429]
                    .includes(error.status)){

                    return res.status(error.status).json({
                        error:error.message
                    });
                }

                throw error;
            }

        });
    }

    function history(pickupId){

        return db.prepare(`
            SELECT status,created_at
            FROM marketplace_pickup_history
            WHERE pickup_id=?
            ORDER BY id
        `).all(pickupId);
    }

    // ==================================
    // PARAMETRES VENDEUR
    // ==================================

    app.get(
        "/api/v3/seller/shops/:id/pickup",
        auth,
        approvedSeller,
        handle(req=>pickup.settings.get(
            req.seller.id,
            id(req.params.id)
        ))
    );

    app.put(
        "/api/v3/seller/shops/:id/pickup",
        auth,
        approvedSeller,
        handle(req=>pickup.settings.save(
            req.seller.id,
            id(req.params.id),
            req.body
        ))
    );

    // ==================================
    // DISPONIBILITE PUBLIQUE
    // ==================================

    app.get(
        "/api/v3/shops/:id/pickup",
        handle(req=>{

            const settings =
                pickup.settings.publicSettings(
                    id(req.params.id)
                );

            return settings
                ? {...settings,enabled:true}
                : {enabled:false};
        })
    );

    // ==================================
    // ESPACE CLIENT
    // ==================================

    app.get(
        "/api/v3/pickups",
        auth,
        handle(req=>{

            return db.prepare(`
                SELECT
                    p.id,
                    p.shipment_id,
                    p.status,
                    p.address_snapshot,
                    p.opening_hours_snapshot,
                    p.instructions_snapshot,
                    p.created_at,
                    p.ready_at,
                    p.collected_at,
                    p.confirmed_at,
                    s.order_id,
                    sh.name AS shop_name

                FROM marketplace_pickup_orders p

                JOIN marketplace_shipments s
                    ON s.id=p.shipment_id

                JOIN marketplace_shops sh
                    ON sh.id=s.shop_id

                WHERE p.buyer_id=?

                ORDER BY p.id DESC LIMIT 200
            `).all(req.user.id).map(row=>({
                ...row,
                history:history(row.id)
            }));
        })
    );

    app.post(
        "/api/v3/pickups/:id/code",
        auth,
        handle((req,res)=>{

            res.set("Cache-Control","no-store");

            return pickup.orders.issueCode(
                req.user.id,
                id(req.params.id)
            );
        })
    );

    app.post(
        "/api/v3/pickups/:id/confirm",
        auth,
        handle(req=>pickup.orders.confirm(
            req.user.id,
            id(req.params.id)
        ))
    );

    // ==================================
    // ESPACE VENDEUR
    // ==================================

    app.get(
        "/api/v3/seller/pickups",
        auth,
        approvedSeller,
        handle(req=>{

            return db.prepare(`
                SELECT
                    p.id,
                    p.shipment_id,
                    p.status,
                    p.address_snapshot,
                    p.opening_hours_snapshot,
                    p.created_at,
                    p.ready_at,
                    p.collected_at,
                    p.confirmed_at,
                    s.order_id,
                    sh.name AS shop_name

                FROM marketplace_pickup_orders p

                JOIN marketplace_shipments s
                    ON s.id=p.shipment_id

                JOIN marketplace_shops sh
                    ON sh.id=s.shop_id

                WHERE p.seller_id=?

                ORDER BY p.id DESC LIMIT 200
            `).all(req.seller.id).map(row=>({
                ...row,
                history:history(row.id)
            }));
        })
    );

    app.post(
        "/api/v3/seller/pickups/:id/prepare",
        auth,
        approvedSeller,
        handle(req=>pickup.orders.prepare(
            req.seller.id,
            id(req.params.id)
        ))
    );

    app.post(
        "/api/v3/seller/pickups/:id/ready",
        auth,
        approvedSeller,
        handle(req=>pickup.orders.ready(
            req.seller.id,
            id(req.params.id)
        ))
    );

    app.post(
        "/api/v3/seller/pickups/:id/collect",
        auth,
        approvedSeller,
        handle(req=>pickup.orders.collect(
            req.seller.id,
            id(req.params.id),
            req.body.code
        ))
    );

    // ==================================
    // ADMINISTRATION
    // ==================================

    app.get(
        "/api/v3/admin/pickups",
        requireAdmin("orders.read"),
        handle(req=>{

            const before = req.query.before
                ? id(req.query.before)
                : Number.MAX_SAFE_INTEGER;

            const rows = db.prepare(`
                SELECT
                    p.id,
                    p.shipment_id,
                    p.buyer_id,
                    p.seller_id,
                    p.status,
                    p.created_at,
                    p.ready_at,
                    p.collected_at,
                    p.confirmed_at,
                    s.order_id,
                    sh.name AS shop_name

                FROM marketplace_pickup_orders p

                JOIN marketplace_shipments s
                    ON s.id=p.shipment_id

                JOIN marketplace_shops sh
                    ON sh.id=s.shop_id

                WHERE p.id < ?

                ORDER BY p.id DESC LIMIT 101
            `).all(before);

            const more = rows.length>100;

            if(more) rows.pop();

            return {
                pickups:rows.map(row=>({
                    ...row,
                    history:history(row.id)
                })),
                nextBefore:more
                    ? rows[rows.length-1].id
                    : null
            };
        })
    );
}

module.exports = {installPickupRoutes};
