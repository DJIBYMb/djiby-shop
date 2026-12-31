
"use strict";

(function(){

    let root=null;
    let generation=0;

    function el(tag,text,className){

        const node=document.createElement(tag);

        if(text!==undefined)
            node.textContent=String(text);

        if(className)
            node.className=className;

        return node;
    }

    function money(value,currency){

        if(
            value===null ||
            value===undefined ||
            !Number.isFinite(Number(value))
        ){

            return "Non disponible";
        }

        return new Intl.NumberFormat("fr-FR",{

            style:"currency",

            currency,

            maximumFractionDigits:
                currency==="EUR"?2:0

        }).format(
            currency==="EUR"
            ?Number(value)/100
            :Number(value)
        );
    }

    function clear(){

        generation++;

        if(root){

            root.remove();
            root=null;
        }
    }

    function section(parent,title){

        const box=el(
            "section",undefined,"stat-section"
        );

        box.append(el("h3",title));

        parent.append(box);

        return box;
    }

    function grid(parent){

        const box=el(
            "div",undefined,"stat-grid"
        );

        parent.append(box);

        return box;
    }

    function card(parent,label,value,note){

        const box=el(
            "div",undefined,"stat-card"
        );

        box.append(
            el("span",label),
            el("strong",value)
        );

        if(note)
            box.append(
                el("p",note,"stat-note")
            );

        parent.append(box);
    }

    function row(parent,label,value){

        const box=el(
            "div",undefined,"stat-row"
        );

        box.append(
            el("span",label),
            el("strong",value)
        );

        parent.append(box);
    }

    function comparison(value){

        if(value===null)
            return "Nouvelle activite";

        return (value>0?"+":"")+
            value+" % vs periode precedente";
    }

    function render(target,data){

        target.replaceChildren();

        const currency=data.period.currency;

        const format=value=>money(value,currency);

        const current=data.current;

        const main=grid(target);

        card(
            main,
            "Volume des ventes simulees",
            format(current.gross),
            comparison(data.comparison.gross)
        );

        card(
            main,
            "Commissions SunuShop",
            format(current.commissions),
            comparison(data.comparison.commissions)
        );

        card(
            main,
            "Commissions sur articles livres",
            format(current.deliveredCommissions)
        );

        card(
            main,
            "Revenus vendeurs estimes",
            format(current.estimatedSellerRevenue)
        );

        card(
            main,
            "Commandes",
            current.orders,
            comparison(data.comparison.orders)
        );

        card(
            main,
            "Clients uniques",
            current.customers
        );

        card(
            main,
            "Vendeurs avec ventes",
            current.sellers
        );

        card(
            main,
            "Articles vendus",
            current.units
        );

        card(
            main,
            "Taux annulation",
            current.cancellationRate+" %",
            "Par ligne de commande"
        );

        const chartSection=section(
            target,"Evolution des ventes"
        );

        const chart=el(
            "div",undefined,"stat-chart"
        );

        const info=el(
            "p",
            "Selectionnez une barre.",
            "stat-note"
        );

        const max=Math.max(
            1,...data.daily.map(day=>day.gross)
        );

        for(const day of data.daily){

            const bar=el(
                "div",undefined,"stat-bar"
            );

            bar.style.height=
                Math.max(1,day.gross/max*100)+"%";

            const description=
                day.day+" : "+
                format(day.gross)+
                " - Commissions : "+
                format(day.commissions);

            bar.title=description;
            bar.tabIndex=0;

            bar.setAttribute(
                "aria-label",description
            );

            for(const event of [
                "mouseenter","focus","click"
            ]){

                bar.addEventListener(
                    event,
                    ()=>info.textContent=description
                );
            }

            chart.append(bar);
        }

        chartSection.append(chart,info);

        const financial=section(
            target,"Protection financiere globale"
        );

        financial.append(el(
            "p",
            "Soldes toutes periodes, en simulation.",
            "stat-note"
        ));

        const financialGrid=grid(financial);

        const wallet=data.financialProtection||{};

        const financialLabels={

            deliveredRevenue:
                "Revenus sur articles livres",

            available:
                "Soldes disponibles",

            upcoming:
                "Soldes a venir",

            blocked:
                "Revenus livres bloques",

            upcomingBlocked:
                "Revenus a venir bloques",

            reserved:
                "Retraits reserves",

            pendingWithdrawals:
                "Retraits en attente",

            approvedWithdrawals:
                "Retraits approuves",

            pendingRefunds:
                "Remboursements simules en attente",

            deficit:
                "Ecarts financiers"
        };

        let financialCount=0;

        for(const [key,label] of
            Object.entries(financialLabels)){

            if(
                typeof wallet[key]==="number" &&
                Number.isFinite(wallet[key])
            ){

                card(
                    financialGrid,
                    label,
                    format(wallet[key])
                );

                financialCount++;
            }
        }

        if(!financialCount){

            financial.append(el(
                "p",
                "Details financiers non disponibles.",
                "stat-warning"
            ));
        }

        if(
            wallet.discrepancy===true ||
            Number(wallet.deficit)>0
        ){

            financial.append(el(
                "p",
                "Attention : ecart financier detecte.",
                "stat-warning"
            ));
        }

        const activity=section(
            target,"Activite generale de la plateforme"
        );

        activity.append(el(
            "p",
            "Toutes les devises et toutes les periodes.",
            "stat-note"
        ));

        const activityGrid=grid(activity);

        const labels={

            users:"Comptes inscrits",

            activeUsers:"Comptes actifs",

            approvedSellers:"Vendeurs approuves",

            pendingSellers:"Vendeurs en attente",

            activeShops:"Boutiques actives",

            approvedProducts:"Produits approuves",

            pendingProducts:"Produits en attente",

            activeClaims:"Litiges actifs",

            pendingReports:"Signalements en attente"
        };

        for(const [key,label] of Object.entries(labels)){

            card(
                activityGrid,label,data.counts[key]
            );
        }

        const sellers=section(
            target,"Classement des vendeurs"
        );

        data.topSellers.forEach((seller,index)=>{

            row(
                sellers,
                (index+1)+". "+seller.name,
                format(seller.gross)+
                " - "+seller.orders+" commande(s)"
            );
        });

        if(!data.topSellers.length)
            sellers.append(el("p","Aucune vente."));

        const products=section(
            target,"Produits les plus vendus"
        );

        data.topProducts.forEach((product,index)=>{

            row(
                products,
                (index+1)+". "+product.name,
                product.units+" article(s) - "+
                format(product.gross)
            );
        });

        if(!data.topProducts.length)
            products.append(el("p","Aucune vente."));

        const promotions=section(
            target,"Statistiques des promotions"
        );

        row(
            promotions,
            "Promotions utilisees",
            data.promotions.promotionsUsed
        );

        row(
            promotions,
            "Commandes avec remise produit",
            data.promotions.promotedOrders
        );

        row(
            promotions,
            "Remises sur les produits",
            format(data.promotions.productDiscounts)
        );

        const orders=section(
            target,"Etat des lignes de commande"
        );

        const statuses={

            pending:"En attente",

            preparing:"En preparation",

            shipped:"Expediees",

            delivered:"Livrees",

            cancelled:"Annulees"
        };

        for(const item of data.fulfillment){

            row(
                orders,
                statuses[item.status]||item.status,
                item.lines
            );
        }

        const stock=section(
            target,"Surveillance des stocks"
        );

        stock.append(el(
            "p",
            "Produits approuves avec 5 articles ou moins.",
            "stat-note"
        ));

        for(const product of data.lowStock){

            row(
                stock,
                product.name+" - "+product.shop_name,
                product.stock+" restant(s)"
            );
        }

        if(!data.lowStock.length)
            stock.append(el("p","Aucune alerte."));

        target.append(el(
            "p",
            "Simulation uniquement. Montants hors livraison. "+
            "Journees calculees en UTC.",
            "stat-note"
        ));
    }

    function mount(){

        const dashboard=document.getElementById(
            "dashboard"
        );

        const workspace=document.getElementById(
            "workspace"
        );

        if(
            !dashboard ||
            dashboard.hidden ||
            !workspace ||
            workspace.hidden
        ){

            return;
        }

        if(root && root.isConnected)
            return;

        root=el(
            "section",
            undefined,
            "sunu-admin-statistics"
        );

        root.id="sunushop-admin-statistics";

        root.append(
            el("h2","Statistiques generales SunuShop"),
            el(
                "p",
                "Pilotage et suivi de la marketplace."
            )
        );

        const filters=el(
            "div",undefined,"stat-filters"
        );

        function select(values,label){

            const node=el("select");

            node.setAttribute("aria-label",label);

            for(const [value,text] of values){

                const option=el("option",text);

                option.value=value;

                node.append(option);
            }

            return node;
        }

        const days=select([
            ["7","7 jours"],
            ["30","30 jours"],
            ["90","90 jours"],
            ["365","365 jours"]
        ],"Periode");

        days.value="30";

        const currency=select([
            ["XOF","FCFA"],
            ["EUR","EUR"]
        ],"Devise");

        const refresh=el(
            "button","Actualiser"
        );

        refresh.type="button";

        const exportButton=el(
            "button","Exporter CSV"
        );

        exportButton.type="button";
        exportButton.disabled=true;

        filters.append(
            days,currency,refresh,exportButton
        );

        const status=el("p","Chargement...");

        status.setAttribute("role","status");

        const content=el("div");

        root.append(filters,status,content);

        dashboard.append(root);

        const mountedRoot=root;

        let lastData=null;

        async function load(){

            const current=++generation;

            lastData=null;

            exportButton.disabled=true;

            content.replaceChildren();

            status.textContent="Chargement...";

            try{

                const query=new URLSearchParams({

                    days:days.value,

                    currency:currency.value
                });

                const data=await api.request(
                    "/api/v3/admin/statistics/dashboard?"+
                    query.toString()
                );

                if(
                    current!==generation ||
                    root!==mountedRoot ||
                    !mountedRoot.isConnected ||
                    workspace.hidden ||
                    dashboard.hidden
                ){

                    return;
                }

                render(content,data);

                lastData=data;

                exportButton.disabled=false;

                status.textContent=
                    "Statistiques actualisees.";

            }catch(error){

                if(
                    current===generation &&
                    root===mountedRoot
                ){

                    status.textContent=
                        error.message||
                        "Statistiques indisponibles.";
                }
            }
        }

        exportButton.addEventListener(
            "click",()=>{

                if(
                    !lastData ||
                    root!==mountedRoot ||
                    workspace.hidden ||
                    dashboard.hidden
                ){

                    return;
                }

                const currency=
                    lastData.period.currency;

                const convert=value=>
                    currency==="EUR"
                    ?(value/100).toFixed(2)
                    :String(value);

                const rows=[
                    "Date;Devise;Ventes_simulees;Commissions;Commandes"
                ];

                for(const day of lastData.daily){

                    rows.push([
                        day.day,
                        currency,
                        convert(day.gross),
                        convert(day.commissions),
                        day.orders
                    ].join(";"));
                }

                const blob=new Blob(
                    ["\uFEFF"+rows.join("\r\n")],
                    {type:"text/csv;charset=utf-8"}
                );

                const url=URL.createObjectURL(blob);

                const link=el("a");

                link.href=url;

                link.download=
                    "sunushop-statistiques-admin.csv";

                document.body.append(link);

                link.click();

                link.remove();

                setTimeout(
                    ()=>URL.revokeObjectURL(url),
                    1000
                );
            }
        );

        days.addEventListener("change",load);

        currency.addEventListener("change",load);

        refresh.addEventListener("click",load);

        load();
    }

    window.sunuAdminStatistics={
        mount,clear
    };

    window.addEventListener(
        "admin-session-expired",clear
    );

    window.addEventListener(
        "pagehide",clear
    );

})();
