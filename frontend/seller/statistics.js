
"use strict";

(function(){

    let root;
    let generation=0;
    let timer;
    let busy=false;

    function el(tag,text,className){

        const node=document.createElement(tag);

        if(text!==undefined)
            node.textContent=String(text);

        if(className)
            node.className=className;

        return node;
    }

    function money(value,currency){

        const amount=currency==="EUR"
            ?Number(value||0)/100
            :Number(value||0);

        return new Intl.NumberFormat("fr-FR",{

            style:"currency",

            currency,

            maximumFractionDigits:
                currency==="EUR"?2:0

        }).format(amount);
    }

    function clear(){

        generation++;
        busy=false;

        if(root){

            root.remove();
            root=null;
        }
    }

    function connected(){

        return typeof api!=="undefined" &&
            typeof api.connected==="function" &&
            api.connected();
    }

    function select(values){

        const node=el("select");

        for(const [value,label] of values){

            const option=el("option",label);

            option.value=value;

            node.append(option);
        }

        return node;
    }

    function section(parent,title){

        const box=el(
            "section",undefined,"sunu-stat-section"
        );

        box.append(el("h3",title));

        parent.append(box);

        return box;
    }

    function card(grid,label,value,note){

        const box=el(
            "div",undefined,"sunu-stat-card"
        );

        box.append(
            el("span",label),
            el("strong",value)
        );

        if(note)
            box.append(
                el("div",note,"sunu-stat-note")
            );

        grid.append(box);
    }

    function row(box,label,value){

        const line=el(
            "div",undefined,"sunu-stat-row"
        );

        line.append(
            el("span",label),
            el("strong",value)
        );

        box.append(line);
    }

    function percent(value){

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

        const wallet=data.wallet;

        const grid=el(
            "div",undefined,"sunu-stat-grid"
        );

        target.append(grid);

        card(
            grid,
            "Chiffre d'affaires simule",
            format(current.gross),
            percent(data.comparison.gross)
        );

        card(
            grid,
            "Commandes",
            current.orders,
            percent(data.comparison.orders)
        );

        card(
            grid,
            "Articles vendus",
            current.units,
            percent(data.comparison.units)
        );

        card(
            grid,
            "Clients uniques",
            current.customers,
            percent(data.comparison.customers)
        );

        card(
            grid,
            "Revenus estimes",
            format(current.estimatedNet),
            "Apres commission, avant litiges"
        );

        card(
            grid,
            "Commandes livrees",
            format(current.deliveredGross),
            "Montant des articles livres"
        );

        card(
            grid,
            "Commissions",
            format(current.commissions)
        );

        card(
            grid,
            "Taux d'annulation",
            current.cancellationRate+" %",
            "Par ligne de commande"
        );

        const graph=section(
            target,"Evolution du chiffre d'affaires"
        );

        const chart=el(
            "div",undefined,"sunu-stat-chart"
        );

        const label=el(
            "p","Survolez une barre pour voir le montant.",
            "sunu-stat-note"
        );

        const max=Math.max(
            1,...data.daily.map(day=>day.gross)
        );

        for(const day of data.daily){

            const bar=el(
                "div",undefined,"sunu-stat-bar"
            );

            bar.style.height=
                Math.max(1,day.gross/max*100)+"%";

            const description=
                day.day+" : "+format(day.gross);

            bar.title=description;
            bar.tabIndex=0;

            bar.setAttribute(
                "aria-label",description
            );

            bar.addEventListener(
                "mouseenter",
                ()=>label.textContent=description
            );

            bar.addEventListener(
                "focus",
                ()=>label.textContent=description
            );

            chart.append(bar);
        }

        graph.append(chart,label);

        const walletSection=section(
            target,"Situation financiere globale du vendeur"
        );

        walletSection.append(el(
            "p",
            "Toutes les boutiques - hors filtre de periode.",
            "sunu-stat-note"
        ));

        const walletGrid=el(
            "div",undefined,"sunu-stat-grid"
        );

        walletSection.append(walletGrid);

        card(
            walletGrid,
            "Solde disponible",
            format(wallet.available)
        );

        card(
            walletGrid,
            "Solde a venir",
            format(wallet.upcoming)
        );

        card(
            walletGrid,
            "Revenus livres bloques",
            format(wallet.blocked)
        );

        card(
            walletGrid,
            "Revenus a venir bloques",
            format(wallet.upcomingBlocked)
        );

        if(wallet.discrepancy){

            walletSection.append(el(
                "p",
                "Attention : ecart financier detecte.",
                "sunu-stat-alert"
            ));
        }

        const top=section(
            target,"Produits les plus vendus"
        );

        for(const product of data.topProducts){

            row(
                top,
                product.name,
                product.units+" vente(s) - "+
                format(product.gross)
            );
        }

        if(!data.topProducts.length)
            top.append(el("p","Aucun produit."));

        const low=section(
            target,"Produits les moins vendus"
        );

        for(const product of data.lowPerformers){

            row(
                low,
                product.name,
                product.units+" vente(s)"
            );
        }

        const promotions=section(
            target,"Performances des promotions"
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

        const stock=section(
            target,"Alertes de stock faible"
        );

        for(const product of data.lowStock){

            row(
                stock,
                product.name,
                product.stock+" restant(s)"
            );
        }

        if(!data.lowStock.length)
            stock.append(el("p","Aucune alerte."));

        target.append(el(
            "p",
            "Donnees simulees. Journees calculees en UTC.",
            "sunu-stat-note"
        ));
    }

    function mount(){

        if(root || !connected())
            return;

        const dashboard=document.getElementById(
            "dashboard"
        );

        if(!dashboard ||
           !dashboard.getClientRects().length)
            return;

        root=el(
            "section",undefined,"sunu-statistics"
        );

        root.id="sunushop-statistics";

        root.append(
            el("h2","Statistiques SunuShop"),
            el(
                "p",
                "Analysez les performances de votre activite."
            )
        );

        const filters=el(
            "div",undefined,"sunu-stat-filters"
        );

        const days=select([
            ["7","7 jours"],
            ["30","30 jours"],
            ["90","90 jours"],
            ["365","365 jours"]
        ]);

        days.value="30";

        const currency=select([
            ["XOF","FCFA"],
            ["EUR","EUR"]
        ]);

        const shop=select([
            ["","Toutes les boutiques"]
        ]);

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
            days,currency,shop,refresh,exportButton
        );

        const status=el("p","Chargement...");
        const content=el("div");

        root.append(
            filters,status,content
        );

        dashboard.append(root);

        let lastData=null;

        function query(){

            const params=new URLSearchParams({

                days:days.value,

                currency:currency.value
            });

            if(shop.value)
                params.set("shopId",shop.value);

            return params.toString();
        }

        async function load(){

            const current=++generation;

            busy=true;

            lastData=null;

            exportButton.disabled=true;

            status.textContent="Chargement...";

            content.replaceChildren();

            try{

                const data=await api.request(
                    "/api/v3/seller/statistics?"+
                    query()
                );

                if(current!==generation ||
                   !connected() ||
                   !root)
                    return;

                const selected=shop.value;

                shop.replaceChildren();

                const all=el(
                    "option","Toutes les boutiques"
                );

                all.value="";

                shop.append(all);

                for(const item of data.shops){

                    const option=el(
                        "option",item.name
                    );

                    option.value=String(item.id);

                    shop.append(option);
                }

                shop.value=selected;

                render(content,data);

                lastData=data;

                exportButton.disabled=false;

                status.textContent=
                    "Statistiques actualisees.";

            }catch(error){

                if(current===generation){

                    status.textContent=
                        error.message||
                        "Statistiques indisponibles.";
                }

            }finally{

                if(current===generation)
                    busy=false;
            }
        }

        exportButton.addEventListener(
            "click",()=>{

                if(!lastData || !connected())
                    return;

                const rows=[
                    "Date;Devise;Montant;Commandes"
                ];

                for(const day of lastData.daily){

                    const amount=
                        lastData.period.currency==="EUR"
                        ?(day.gross/100).toFixed(2)
                        :day.gross;

                    rows.push([
                        day.day,
                        lastData.period.currency,
                        amount,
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
                    "sunushop-statistiques.csv";

                link.click();

                setTimeout(
                    ()=>URL.revokeObjectURL(url),
                    1000
                );
            }
        );

        for(const filter of [days,currency,shop]){

            filter.addEventListener(
                "change",load
            );
        }

        refresh.addEventListener(
            "click",load
        );

        load();
    }

    function tick(){

        if(!connected()){

            if(root) clear();

            return;
        }

        if(root && !root.isConnected)
            clear();

        if(!root && !busy)
            mount();
    }

    window.addEventListener(
        "seller-session-expired",clear
    );

    window.addEventListener(
        "pagehide",()=>{

            clearInterval(timer);

            clear();
        }
    );

    window.sunuStatistics={
        mount,clear
    };

    timer=setInterval(tick,1000);

    tick();
})();
