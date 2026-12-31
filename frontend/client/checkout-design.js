
/* SUNUSHOP_CHECKOUT_DESIGN_30E */

(function(){

    "use strict";

    function initialize(){

        const $=id=>document.getElementById(id);

        const cart=$("cart-items");
        const orders=$("order-items");
        const delivery=$("delivery-panel");

        if(!cart || !orders || !delivery){

            return;
        }

        function normalize(value){

            return String(value || "")
                .normalize("NFD")
                .replace(/[\u0300-\u036f]/g,"")
                .trim()
                .toLowerCase();
        }

        function updateCart(){

            const items=cart.querySelectorAll(
                ":scope > .item"
            );

            let quantity=0;
            let known=true;

            for(const item of items){

                const paragraphs=item.querySelectorAll(
                    ":scope > p"
                );

                let found=false;

                for(const paragraph of paragraphs){

                    const text=normalize(
                        paragraph.textContent
                    );

                    const match=text.match(
                        /^quantite\s*:\s*([0-9]+)$/
                    );

                    if(match){

                        quantity+=Number(match[1]);
                        found=true;

                        paragraph.classList.add(
                            "sunu-cart-quantity"
                        );

                    }else if(
                        /(?:\u20ac|eur|xof|f\s?cfa)/i
                            .test(paragraph.textContent)
                    ){

                        paragraph.classList.add(
                            "sunu-cart-price"
                        );
                    }
                }

                if(!found) known=false;

                for(const button of item.querySelectorAll(
                    "button"
                )){

                    const text=button.textContent.trim();

                    if(text==="+" || text==="-"){

                        button.classList.add(
                            "sunu-quantity-button"
                        );

                        button.setAttribute(
                            "aria-label",
                            text==="+"
                                ? "Augmenter la quantite"
                                : "Diminuer la quantite"
                        );

                    }else if(
                        normalize(text)==="supprimer"
                    ){

                        button.classList.add(
                            "sunu-remove-button"
                        );
                    }
                }
            }

            const summary=$("sunu-cart-count");

            if(summary){

                let text="";

                if(!items.length){

                    text="Aucun article affiche";

                }else if(known){

                    text=quantity+" article(s)";

                }else{

                    text=items.length+" ligne(s)";
                }

                if(summary.textContent!==text){

                    summary.textContent=text;
                }
            }
        }

        function updateDelivery(){

            for(const input of delivery.querySelectorAll(
                "input"
            )){

                const text=normalize(
                    input.placeholder+" "+
                    input.getAttribute("aria-label")
                );

                if(text.includes("promotion")){

                    input.classList.add(
                        "sunu-promotion-input"
                    );
                }
            }

            for(const label of delivery.querySelectorAll(
                "label"
            )){

                if(
                    label.querySelector(
                        'input[type="checkbox"]'
                    ) &&
                    normalize(label.textContent)
                        .includes("retrait")
                ){

                    label.classList.add(
                        "sunu-pickup-option"
                    );
                }
            }
        }

        const states={
            pending:"En attente",
            preparing:"En pr\u00e9paration",
            shipped:"Exp\u00e9di\u00e9e",
            delivered:"Livr\u00e9e",
            cancelled:"Annul\u00e9e"
        };

        const progression=[
            "pending",
            "preparing",
            "shipped",
            "delivered"
        ];

        const labels=[
            "Commande",
            "Pr\u00e9paration",
            "Exp\u00e9dition",
            "Livraison"
        ];

        function updateOrders(){

            for(const item of orders.querySelectorAll(
                ":scope > .item"
            )){

                let state=null;

                for(const paragraph of item.querySelectorAll(
                    ":scope > p"
                )){

                    const text=normalize(
                        paragraph.textContent
                    );

                    const match=text.match(
                        /^statut\s*:\s*([a-z_]+)$/
                    );

                    if(match && states[match[1]]){

                        state=match[1];

                        paragraph.dataset.state=state;

                        paragraph.classList.add(
                            "sunu-order-status"
                        );

                        paragraph.textContent=
                            "Statut : "+states[state];

                    }else if(
                        paragraph.classList.contains(
                            "sunu-order-status"
                        ) &&
                        states[paragraph.dataset.state]
                    ){

                        state=paragraph.dataset.state;
                    }
                }

                const existing=item.querySelector(
                    ":scope > .sunu-order-timeline"
                );

                const index=progression.indexOf(state);

                if(index<0){

                    if(existing) existing.remove();

                    continue;
                }

                if(
                    existing &&
                    existing.dataset.state===state
                ){

                    continue;
                }

                if(existing) existing.remove();

                const timeline=document.createElement(
                    "div"
                );

                timeline.className="sunu-order-timeline";
                timeline.dataset.state=state;

                timeline.setAttribute(
                    "aria-label",
                    "Progression de la commande"
                );

                for(let i=0;i<labels.length;i++){

                    const stage=document.createElement(
                        "div"
                    );

                    stage.className="sunu-order-stage";

                    stage.dataset.complete=
                        String(i<=index);

                    stage.textContent=labels[i];

                    if(i===index){

                        stage.setAttribute(
                            "aria-current",
                            "step"
                        );
                    }

                    timeline.append(stage);
                }

                item.append(timeline);
            }
        }

        let scheduled=false;

        function update(){

            scheduled=false;

            updateCart();
            updateDelivery();
            updateOrders();
        }

        function schedule(){

            if(scheduled) return;

            scheduled=true;

            requestAnimationFrame(update);
        }

        const observer=new MutationObserver(schedule);

        for(const target of [
            cart,orders,delivery
        ]){

            observer.observe(target,{

                childList:true,
                subtree:true,
                characterData:true
            });
        }

        window.addEventListener(
            "pageshow",
            schedule
        );

        window.addEventListener(
            "session-expired",
            schedule
        );

        schedule();
    }

    if(document.readyState==="loading"){

        document.addEventListener(
            "DOMContentLoaded",
            initialize,
            {once:true}
        );

    }else{

        initialize();
    }

})();
