"use strict";

const {createFinancialHold}=require("./financial-hold");

const currencies=["EUR","XOF"];

function createFinanceService(db){

    const financialHold=createFinancialHold(db);

    function summary(){

        return db.transaction(()=>{

            const result=[];

            for(const currency of currencies){

                const sales=db.prepare(`
                    SELECT
                        COUNT(DISTINCT o.id) AS orders,
                        COALESCE(SUM(i.quantity),0) AS quantity,
                        COALESCE(SUM(
                            i.unit_price*i.quantity
                        ),0) AS gross,
                        COALESCE(SUM(i.commission),0)
                            AS commissions
                    FROM marketplace_order_items i
                    JOIN marketplace_orders o
                        ON o.id=i.order_id
                    WHERE o.currency=?
                `).get(currency);

                const delivered=db.prepare(`
                    SELECT
                        COALESCE(SUM(
                            i.unit_price*i.quantity
                        ),0) AS gross,
                        COALESCE(SUM(i.commission),0)
                            AS commissions,
                        COALESCE(SUM(
                            i.unit_price*i.quantity-i.commission
                        ),0) AS seller_revenue
                    FROM marketplace_order_items i
                    JOIN marketplace_orders o
                        ON o.id=i.order_id
                    WHERE o.currency=?
                    AND i.fulfillment='delivered'
                `).get(currency);

                const withdrawals=db.prepare(`
                    SELECT
                        COALESCE(SUM(
                            CASE WHEN status='pending'
                            THEN amount ELSE 0 END
                        ),0) AS pending,
                        COALESCE(SUM(
                            CASE WHEN status='approved'
                            THEN amount ELSE 0 END
                        ),0) AS approved,
                        COALESCE(SUM(
                            CASE WHEN status='rejected'
                            THEN amount ELSE 0 END
                        ),0) AS rejected
                    FROM marketplace_withdrawals
                    WHERE currency=?
                `).get(currency);

                result.push({

                    currency,

                    orders:sales.orders,

                    quantity:sales.quantity,

                    gross:sales.gross,

                    deliveredGross:delivered.gross,

                    totalCommissions:sales.commissions,

                    deliveredCommissions:delivered.commissions,

                    pendingCommissions:
                        sales.commissions-delivered.commissions,

                    sellerRevenue:delivered.seller_revenue,

                    financialProtection:financialHold.summary(currency),

                    pendingWithdrawals:withdrawals.pending,

                    approvedWithdrawals:withdrawals.approved,

                    rejectedWithdrawals:withdrawals.rejected,

                    simulated:true

                });

            }

            return result;

        })();

    }

    function transactions(limit=100,before=null){

        if(!Number.isSafeInteger(limit) ||
           limit<1 || limit>500){

            throw new Error("Limite invalide");

        }

        if(before!==null &&
           (!Number.isSafeInteger(before) || before<1)){

            throw new Error("Curseur invalide");

        }

        return db.prepare(`
            SELECT
                i.id,
                i.order_id,
                i.product_id,
                i.seller_id,
                i.quantity,
                i.unit_price,
                i.commission,
                i.unit_price*i.quantity AS gross,
                i.unit_price*i.quantity-i.commission
                    AS seller_net,
                i.fulfillment,
                o.currency,
                o.created_at
            FROM marketplace_order_items i
            JOIN marketplace_orders o
                ON o.id=i.order_id
            WHERE (? IS NULL OR i.id<?)
            ORDER BY i.id DESC
            LIMIT ?
        `).all(before,before,limit);

    }


    function sellerBalances(){

        return db.transaction(()=>{

            const sellers=db.prepare(`
                SELECT id,business_name,status
                FROM marketplace_sellers
                ORDER BY id
            `).all();

            const result=[];

            for(const seller of sellers){

                for(const currency of currencies){

                    result.push({
                        sellerId:seller.id,
                        businessName:seller.business_name,
                        status:seller.status,
                        ...financialHold.balance(
                            seller.id,currency
                        )
                    });
                }
            }

            return result;

        })();
    }

    return Object.freeze({

        summary,

        transactions,

        sellerBalances

    });

}

module.exports={createFinanceService};
/* SUNUSHOP_CLAIMS_26B */

/* SUNUSHOP_FINANCE_26IB */
