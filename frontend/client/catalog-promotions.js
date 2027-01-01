/* SUNUSHOP_PROMOTION_SAFE_40Q2B */

"use strict";

window.createSunuCatalogPrice=function(product){

    const root=document.createElement("div");

    root.className="sunu-catalog-price";

    let current=product;
    let timer=null;
    let refreshing=false;

    function el(tag,text,className){

        const node=document.createElement(tag);

        if(text!==undefined)
            node.textContent=String(text);

        if(className)
            node.className=className;

        return node;
    }

    function money(value){

        return new Intl.NumberFormat("fr-FR",{
            style:"currency",
            currency:current.currency
        }).format(
            current.currency==="EUR" ? value/100 : value
        );
    }

    async function refresh(){

        if(refreshing || !root.isConnected)
            return;

        refreshing=true;

        try{

            current=await api.request(
                "/api/v3/catalog/products/"+
                current.id+"/promotion"
            );

        }catch{

            current={
                ...current,
                promotion:null,
                conditionalOffers:[]
            };

        }finally{

            refreshing=false;

            render();
        }
    }

    function render(){

        clearTimeout(timer);

        root.replaceChildren();

        const now=Math.floor(Date.now()/1000);

        const offer=current.promotion;

        const valid=
            offer &&
            offer.endsAt>now &&
            Number.isSafeInteger(current.price) &&
            current.price>0 &&
            Number.isSafeInteger(offer.finalPrice) &&
            offer.finalPrice>0 &&
            offer.finalPrice<current.price;

        const deadlines=[];

        if(valid){

            const badge=offer.kind==="percentage"
                ? "-"+offer.value+" %"
                : "Offre speciale";

            root.append(
                el("span",badge,"sunu-catalog-badge"),
                el("p",offer.title),
                el("del",money(current.price)),
                el(
                    "strong",
                    money(offer.finalPrice),
                    "sunu-catalog-final-price"
                ),
                el(
                    "p",
                    "Economisez "+money(current.price-offer.finalPrice)
                ),
                el(
                    "small",
                    "Prix promotionnel sous reserve "+
                    "des limites d'utilisation. "+
                    "Confirmation dans le panier."
                )
            );

            deadlines.push(offer.endsAt);

        }else{

            root.append(
                el("p",money(current.price),"price")
            );
        }

        for(const condition of current.conditionalOffers||[]){

            if(condition.endsAt<=now)
                continue;

            let label=condition.kind==="free_shipping"
                ? "Livraison offerte sous conditions"
                : condition.kind==="percentage"
                    ? "Offre conditionnelle : -"+
                        condition.value+" %"
                    : "Reduction possible : "+
                        money(condition.value);

            if(condition.requiresCode)
                label+=" - Code requis";

            if(condition.minimumAmount>0)
                label+=" - Minimum "+
                    money(condition.minimumAmount);

            root.append(
                el("p",label,"sunu-catalog-condition")
            );

            deadlines.push(condition.endsAt);
        }

        if(!deadlines.length)
            return;

        const end=Math.min(...deadlines);

        const countdown=el(
            "p","","sunu-promo-countdown"
        );

        root.append(countdown);

        function tick(){

            const seconds=Math.max(
                0,end-Math.floor(Date.now()/1000)
            );

            const days=Math.floor(seconds/86400);

            const hours=Math.floor(seconds%86400/3600);

            const minutes=Math.floor(seconds%3600/60);

            const remaining=seconds%60;

            countdown.textContent=
                "Fin de la prochaine offre : "+
                (days>0 ? days+" j " : "")+
                hours+" h "+
                minutes+" min "+
                remaining+" s";

            if(seconds===0){

                current={
                    ...current,
                    promotion:
                        current.promotion?.endsAt>end
                            ? current.promotion
                            : null,
                    conditionalOffers:
                        (current.conditionalOffers||[])
                            .filter(x=>x.endsAt>end)
                };

                render();

                refresh();

                return;
            }

            if(root.isConnected)
                timer=setTimeout(tick,1000);
        }

        timer=setTimeout(tick,0);
    }

    render();

    return root;
};

/* SUNUSHOP_PROMOTIONS_27F2 */
