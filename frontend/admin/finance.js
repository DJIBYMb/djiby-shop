"use strict";

let financeBefore=null;
let financeBusy=false;

async function loadFinance(){

    const current=generation;

    financeBefore=null;

    $("finance-summary-list").replaceChildren();
    $("finance-balance-list").replaceChildren();
    $("finance-transaction-list").replaceChildren();

    $("finance-more").hidden=true;

    const [summary,balances]=await Promise.all([

        api.request("/api/v3/admin/finance/summary"),

        api.request("/api/v3/admin/finance/seller-balances")

    ]);

    if(current!==generation) return;

    for(const row of summary.currencies){

        const node=card("Résultats — "+row.currency);

        node.append(

            el("p","Chiffre d'affaires simulé"),

            el("p",money(
                row.gross,row.currency
            ),"metric"),

            el("p","Commandes : "+row.orders),

            el("p","Articles vendus : "+row.quantity),

            el("p","Commandes livrées : "+
                money(row.deliveredGross,row.currency)),

            el("p","Commissions totales : "+
                money(row.totalCommissions,row.currency)),

            el("p","Commissions sur livraisons : "+
                money(row.deliveredCommissions,row.currency)),

            el("p","Commissions en attente : "+
                money(row.pendingCommissions,row.currency)),

            el("p","Revenus nets vendeurs : "+
                money(row.sellerRevenue,row.currency)),

            el("p","Retraits en attente : "+
                money(row.pendingWithdrawals,row.currency)),

            el("p","Retraits approuvés : "+
                money(row.approvedWithdrawals,row.currency))

        );

        const protection=row.financialProtection;

        const grid=el(
            "div",undefined,"sunu-finance-grid"
        );

        for(const [title,value,color] of [

            ["Argent a venir",
                protection.upcoming,"orange"],

            ["Argent disponible",
                protection.available,"green"],

            ["Revenus livres bloques",
                protection.blocked,"red"],

            ["Argent a venir bloque",
                protection.upcomingBlocked,"red"],

            ["Retraits en attente",
                row.pendingWithdrawals,"blue"],

            ["Retraits approuves simules",
                row.approvedWithdrawals,"purple"],

            ["Remboursements en attente",
                protection.pendingRefunds,"orange"],

            ["Deficits financiers",
                protection.deficit,"red"]

        ]){

            const metric=el(
                "article",undefined,
                "sunu-finance-card sunu-finance-"+color
            );

            metric.append(
                el("h3",title),
                el("strong",money(value,row.currency))
            );

            grid.append(metric);
        }

        node.append(grid);

        $("finance-summary-list").append(node);

    }

    for(const row of balances.balances){

        const node=card(
            row.businessName+" — "+row.currency
        );

        node.append(

            el("p","Vendeur n° "+row.sellerId),

            el("p","Statut : "+row.status),

            el("p","Revenus nets : "+
                money(row.revenue,row.currency)),

            el("p","Réservé : "+
                money(row.reserved,row.currency)),

            el("p","Disponible : "+
                money(row.available,row.currency),"metric")

        );

        node.append(

            el("p","Argent a venir : "+
                money(row.upcoming,row.currency)),

            el("p","Argent a venir bloque : "+
                money(row.upcomingBlocked,row.currency)),

            el("p","Revenus livres bloques : "+
                money(row.blocked,row.currency)),

            el("p","Retraits en attente : "+
                money(row.pendingWithdrawals,row.currency)),

            el("p","Retraits approuves simules : "+
                money(row.approvedWithdrawals,row.currency)),

            el("p","Deficit : "+
                money(row.deficit,row.currency))

        );

        if(row.discrepancy){

            node.append(el(
                "p",
                "Attention : incohérence financière à vérifier.",
                "notice"
            ));

        }

        $("finance-balance-list").append(node);

    }

    if(!balances.balances.length){

        $("finance-balance-list").append(
            el("p","Aucun vendeur enregistré.")
        );

    }

    await loadFinanceTransactions();

}

async function loadFinanceTransactions(){

    if(financeBusy) return;

    financeBusy=true;

    const current=generation;

    $("finance-more").disabled=true;

    try{

        const params=new URLSearchParams({
            limit:"100"
        });

        if(financeBefore!==null){

            params.set("before",String(financeBefore));

        }

        const result=await api.request(
            "/api/v3/admin/finance/transactions?"+params
        );

        if(current!==generation) return;

        for(const row of result.transactions){

            const node=card(
                "Transaction n° "+row.id
            );

            node.append(

                el("p","Commande n° "+row.order_id),

                el("p","Produit n° "+row.product_id),

                el("p","Vendeur n° "+row.seller_id),

                el("p","Quantité : "+row.quantity),

                el("p","Montant : "+
                    money(row.gross,row.currency)),

                el("p","Commission : "+
                    money(row.commission,row.currency)),

                el("p","Revenu vendeur : "+
                    money(row.seller_net,row.currency)),

                el("p","Statut : "+row.fulfillment),

                el("p",date(row.created_at))

            );

            $("finance-transaction-list").append(node);

        }

        if(!result.transactions.length &&
           financeBefore===null){

            $("finance-transaction-list").append(
                el("p","Aucune transaction.")
            );

        }

        financeBefore=result.nextBefore;

        $("finance-more").hidden=
            financeBefore===null;

    }finally{

        financeBusy=false;

        $("finance-more").disabled=false;

    }

}

$("finance-refresh").addEventListener("click",async()=>{

    if(financeBusy) return;

    const control=$("finance-refresh");

    control.disabled=true;

    try{

        await loadFinance();

    }catch(error){

        message(error.message);

    }finally{

        control.disabled=false;

    }

});

$("finance-more").addEventListener("click",()=>{

    loadFinanceTransactions()
        .catch(error=>message(error.message));

});

$("finance-export").addEventListener("click",async()=>{

    const control=$("finance-export");

    control.disabled=true;

    const current=generation;

    try{

        const blob=await api.download(
            "/api/v3/admin/finance/export/transactions"
        );

        if(current!==generation) return;

        const url=URL.createObjectURL(blob);

        const link=document.createElement("a");

        link.href=url;

        link.download=
            "djibyshop-transactions-simulation.csv";

        document.body.append(link);

        link.click();

        link.remove();

        setTimeout(()=>URL.revokeObjectURL(url),1000);

        message("Rapport CSV téléchargé.");

    }catch(error){

        message(error.message);

    }finally{

        control.disabled=false;

    }

});
/* SUNUSHOP_FINANCE_26IF2 */
