
"use strict";

function createConnectService(db) {

    function status(sellerId) {

        const seller = db.prepare(`
            SELECT id,country,status
            FROM marketplace_sellers
            WHERE id=?
        `).get(sellerId);

        if (!seller || seller.status!=="approved") {
            return {error:"SELLER_NOT_APPROVED"};
        }

        const account = db.prepare(`
            SELECT country,status,charges_enabled,
                   payouts_enabled,details_submitted
            FROM marketplace_stripe_accounts
            WHERE seller_id=?
        `).get(sellerId);

        return {
            provider:"stripe",
            country:seller.country,
            account:account || null,
            connectEnabled:false,
            eligibilityVerified:false,
            simulated:true
        };
    }

    function prepare(sellerId) {

        return db.transaction(() => {

            const seller = db.prepare(`
                SELECT id,country,status
                FROM marketplace_sellers
                WHERE id=?
            `).get(sellerId);

            if (!seller || seller.status!=="approved") {
                return {error:"SELLER_NOT_APPROVED"};
            }

            db.prepare(`
                INSERT INTO marketplace_stripe_accounts(
                    seller_id,country,status
                ) VALUES (?,?,'not_connected')
                ON CONFLICT(seller_id) DO NOTHING
            `).run(sellerId,seller.country);

            return status(sellerId);

        }).immediate();
    }

    return {status,prepare};
}

module.exports = {createConnectService};
