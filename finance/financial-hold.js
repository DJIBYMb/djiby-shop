
"use strict";

const APPEAL_SECONDS=7*86400;

const HOLD_SQL=`
    EXISTS (
        SELECT 1
        FROM marketplace_claims c
        WHERE c.order_item_id=i.id
        AND (
            c.status IN (
                'pending',
                'seller_replied',
                'escalated',
                'approved'
            )
            OR (
                c.status='rejected'
                AND c.updated_at>=unixepoch()-604800
                AND NOT EXISTS (
                    SELECT 1
                    FROM marketplace_claim_reopenings r
                    WHERE r.claim_id=c.id
                )
            )
        )
    )
`;

function isClaimHeld(db,id){

    return !!db.prepare(`
        SELECT 1
        FROM marketplace_claims c
        WHERE c.id=?
        AND (
            c.status IN (
                'pending',
                'seller_replied',
                'escalated',
                'approved'
            )
            OR (
                c.status='rejected'
                AND c.updated_at>=unixepoch()-604800
                AND NOT EXISTS (
                    SELECT 1
                    FROM marketplace_claim_reopenings r
                    WHERE r.claim_id=c.id
                )
            )
        )
    `).get(id);
}

function createFinancialHold(db){

    function balance(sellerId,currency){

        if(!["EUR","XOF"].includes(currency))
            throw new Error("Devise invalide");

        const amounts=db.prepare(`
            SELECT
                COALESCE(SUM(
                    i.quantity*i.unit_price-i.commission
                ),0) AS delivered,

                COALESCE(SUM(
                    CASE WHEN ${HOLD_SQL}
                    THEN i.quantity*i.unit_price-i.commission
                    ELSE 0 END
                ),0) AS blocked

            FROM marketplace_order_items i

            JOIN marketplace_orders o
                ON o.id=i.order_id

            WHERE i.seller_id=?
            AND o.currency=?
 AND (
        EXISTS (
            SELECT 1
            FROM marketplace_payment_transactions p

            WHERE p.order_id=o.id

            AND p.status='simulation_recorded'

            AND p.currency=o.currency

            AND p.amount=o.total

            AND typeof(p.amount)='integer'

            AND p.amount>0

            AND typeof(o.total)='integer'

            AND typeof(o.shipping_fee)='integer'

            AND o.shipping_fee>=0

            AND o.total=(
                SELECT COALESCE(
                    SUM(oi.quantity*oi.unit_price),0
                )
                FROM marketplace_order_items oi
                WHERE oi.order_id=o.id
            )+o.shipping_fee

            AND (
                SELECT COUNT(*)
                FROM marketplace_payment_transactions px
                WHERE px.order_id=o.id
            )=1

            AND NOT EXISTS (

                SELECT 1
                FROM marketplace_order_items oi

                WHERE oi.order_id=o.id

                AND (

                    oi.quantity<=0

                    OR oi.unit_price<=0

                    OR oi.commission<0

                    OR oi.commission>
                        oi.quantity*oi.unit_price

                    OR typeof(oi.quantity)<>'integer'

                    OR typeof(oi.unit_price)<>'integer'

                    OR typeof(oi.commission)<>'integer'

        OR (
            SELECT COUNT(*)
            FROM marketplace_financial_ledger l
            WHERE l.reference_type='order_item'
            AND l.reference_id=oi.id
            AND l.entry_type='sale_pending'
        )<>CASE
            WHEN oi.quantity*oi.unit_price-
                 oi.commission>0
            THEN 1
            ELSE 0
        END

        OR (
            oi.quantity*oi.unit_price-
            oi.commission>0

            AND NOT EXISTS (

                SELECT 1
                FROM marketplace_financial_ledger l

                WHERE l.reference_type='order_item'

                AND l.reference_id=oi.id

                AND l.entry_type='sale_pending'

                AND l.seller_id=oi.seller_id

                AND l.currency=o.currency

                AND l.amount=
                    oi.quantity*oi.unit_price-
                    oi.commission

                AND typeof(l.amount)='integer'

                AND l.amount>0

                AND l.simulated=1
            )
        )
    

                    OR (
                        SELECT COUNT(*)
                        FROM marketplace_payment_allocations ax

                        WHERE ax.transaction_id=p.id

                        AND ax.order_item_id=oi.id
                    )<>1

                    OR NOT EXISTS (

                        SELECT 1
                        FROM marketplace_payment_allocations a

                        WHERE a.transaction_id=p.id

                        AND a.order_item_id=oi.id

                        AND a.seller_id=oi.seller_id

                        

                        AND a.gross=
                            oi.quantity*oi.unit_price

                        AND a.commission=
                            oi.commission

                        AND a.seller_net=
                            oi.quantity*oi.unit_price-
                            oi.commission
                    )
                )
            )

            AND (
                SELECT COUNT(*)
                FROM marketplace_payment_allocations ax
                WHERE ax.transaction_id=p.id
            )=(
                SELECT COUNT(*)
                FROM marketplace_order_items oi
                WHERE oi.order_id=o.id
            )
        )
    )
            AND i.fulfillment='delivered'
        `).get(sellerId,currency);

        const upcoming=db.prepare(`
            SELECT
                COALESCE(SUM(
                    CASE WHEN NOT ${HOLD_SQL}
                    THEN i.quantity*i.unit_price-i.commission
                    ELSE 0 END
                ),0) AS upcoming,

                COALESCE(SUM(
                    CASE WHEN ${HOLD_SQL}
                    THEN i.quantity*i.unit_price-i.commission
                    ELSE 0 END
                ),0) AS upcomingBlocked

            FROM marketplace_order_items i

            JOIN marketplace_orders o
                ON o.id=i.order_id

            WHERE i.seller_id=?
            AND o.currency=?
 AND (
        EXISTS (
            SELECT 1
            FROM marketplace_payment_transactions p

            WHERE p.order_id=o.id

            AND p.status='simulation_recorded'

            AND p.currency=o.currency

            AND p.amount=o.total

            AND typeof(p.amount)='integer'

            AND p.amount>0

            AND typeof(o.total)='integer'

            AND typeof(o.shipping_fee)='integer'

            AND o.shipping_fee>=0

            AND o.total=(
                SELECT COALESCE(
                    SUM(oi.quantity*oi.unit_price),0
                )
                FROM marketplace_order_items oi
                WHERE oi.order_id=o.id
            )+o.shipping_fee

            AND (
                SELECT COUNT(*)
                FROM marketplace_payment_transactions px
                WHERE px.order_id=o.id
            )=1

            AND NOT EXISTS (

                SELECT 1
                FROM marketplace_order_items oi

                WHERE oi.order_id=o.id

                AND (

                    oi.quantity<=0

                    OR oi.unit_price<=0

                    OR oi.commission<0

                    OR oi.commission>
                        oi.quantity*oi.unit_price

                    OR typeof(oi.quantity)<>'integer'

                    OR typeof(oi.unit_price)<>'integer'

                    OR typeof(oi.commission)<>'integer'

        OR (
            SELECT COUNT(*)
            FROM marketplace_financial_ledger l
            WHERE l.reference_type='order_item'
            AND l.reference_id=oi.id
            AND l.entry_type='sale_pending'
        )<>CASE
            WHEN oi.quantity*oi.unit_price-
                 oi.commission>0
            THEN 1
            ELSE 0
        END

        OR (
            oi.quantity*oi.unit_price-
            oi.commission>0

            AND NOT EXISTS (

                SELECT 1
                FROM marketplace_financial_ledger l

                WHERE l.reference_type='order_item'

                AND l.reference_id=oi.id

                AND l.entry_type='sale_pending'

                AND l.seller_id=oi.seller_id

                AND l.currency=o.currency

                AND l.amount=
                    oi.quantity*oi.unit_price-
                    oi.commission

                AND typeof(l.amount)='integer'

                AND l.amount>0

                AND l.simulated=1
            )
        )
    

                    OR (
                        SELECT COUNT(*)
                        FROM marketplace_payment_allocations ax

                        WHERE ax.transaction_id=p.id

                        AND ax.order_item_id=oi.id
                    )<>1

                    OR NOT EXISTS (

                        SELECT 1
                        FROM marketplace_payment_allocations a

                        WHERE a.transaction_id=p.id

                        AND a.order_item_id=oi.id

                        AND a.seller_id=oi.seller_id

                        

                        AND a.gross=
                            oi.quantity*oi.unit_price

                        AND a.commission=
                            oi.commission

                        AND a.seller_net=
                            oi.quantity*oi.unit_price-
                            oi.commission
                    )
                )
            )

            AND (
                SELECT COUNT(*)
                FROM marketplace_payment_allocations ax
                WHERE ax.transaction_id=p.id
            )=(
                SELECT COUNT(*)
                FROM marketplace_order_items oi
                WHERE oi.order_id=o.id
            )
        )
    )
            AND i.fulfillment IN (
                'pending','preparing','shipped'
            )
        `).get(sellerId,currency);

        const withdrawals=db.prepare(`
            SELECT
                COALESCE(SUM(
                    CASE WHEN status='pending'
                    THEN amount ELSE 0 END
                ),0) AS pending,

                COALESCE(SUM(
                    CASE WHEN status='approved'
                    THEN amount ELSE 0 END
                ),0) AS approved

            FROM marketplace_withdrawals

            WHERE seller_id=?
            AND currency=?
        `).get(sellerId,currency);

        const revenue=amounts.delivered-amounts.blocked;

        const reserved=
            withdrawals.pending+withdrawals.approved;

        return {
            currency,
            deliveredRevenue:amounts.delivered,
            upcoming:upcoming.upcoming,
            upcomingBlocked:upcoming.upcomingBlocked,
            blocked:amounts.blocked,
            revenue,
            reserved,
            pendingWithdrawals:withdrawals.pending,
            approvedWithdrawals:withdrawals.approved,
            available:Math.max(0,revenue-reserved),
            discrepancy:reserved>revenue,
            deficit:Math.max(0,reserved-revenue),
            simulated:true
        };
    }

    function summary(currency){

        const sellers=db.prepare(
            "SELECT id FROM marketplace_sellers"
        ).all();

        const result={
            deliveredRevenue:0,
            upcoming:0,
            upcomingBlocked:0,
            blocked:0,
            revenue:0,
            reserved:0,
            available:0,
            deficit:0,
            pendingRefunds:0
        };

        for(const seller of sellers){

            const wallet=balance(seller.id,currency);

            for(const key of [
                "deliveredRevenue",
                "upcoming",
                "upcomingBlocked",
                "blocked",
                "revenue",
                "reserved",
                "available",
                "deficit"
            ]){

                result[key]+=wallet[key];
            }
        }

        result.pendingRefunds=db.prepare(`
            SELECT COALESCE(SUM(amount),0) AS total
            FROM marketplace_refund_requests
            WHERE currency=?
            AND status='simulation_pending'
        `).get(currency).total;

        return result;
    }

    return Object.freeze({
        balance,
        summary
    });
}

module.exports={
    createFinancialHold,
    isClaimHeld,
    APPEAL_SECONDS
};

/* SUNUSHOP_FINANCE_26IB */

/* SUNUSHOP_FINANCE_26IF2 */
