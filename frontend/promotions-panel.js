
"use strict";

window.createSunuPromotions=function(role,api){

    let generation=0;
    let busy=false;

    const prefix="/api/v3/"+role+"/promotions";

    function el(tag,text,className){

        const node=document.createElement(tag);

        if(text!==undefined)
            node.textContent=String(text);

        if(className)
            node.className=className;

        return node;
    }

    function money(value,currency){

        return new Intl.NumberFormat("fr-FR",{
            style:"currency",
            currency
        }).format(
            currency==="EUR" ? value/100 : value
        );
    }

    function date(value){

        return new Date(Number(value)*1000)
            .toLocaleString("fr-FR");
    }

    const root=el(
        "section",
        undefined,
        "sunu-promo-panel"
    );

    const feedback=el(
        "p",
        "",
        "sunu-promo-feedback"
    );

    feedback.setAttribute("role","status");

    const content=el("div");

    root.append(
        el("h2","Promotions SunuShop"),
        feedback,
        content
    );

    function action(text,fn){

        const button=el(
            "button",
            text,
            "sunu-promo-button"
        );

        button.type="button";

        button.addEventListener("click",async()=>{

            if(busy) return;

            busy=true;
            button.disabled=true;

            const current=generation;

            feedback.textContent="";

            try{

                await fn();

            }catch(error){

                if(current===generation)
                    feedback.textContent=error.message;

            }finally{

                busy=false;
                button.disabled=false;
            }
        });

        return button;
    }

    function clear(){

        generation++;

        feedback.textContent="";
        content.replaceChildren();
    }

    function status(row){

        const now=Math.floor(Date.now()/1000);

        if(row.status==="disabled")
            return "Desactivee";

        if(row.ends_at<=now)
            return "Expiree";

        if(row.uses>=row.max_uses)
            return "Epuisee";

        if(row.starts_at>now)
            return "Programmee";

        return "Active";
    }

    function promotionCard(row){

        const card=el(
            "article",
            undefined,
            "sunu-promo-card"
        );

        const type=row.kind==="percentage"
            ? "-"+row.value+" %"
            : row.kind==="fixed"
                ? "-"+money(row.value,row.currency)
                : "Livraison gratuite";

        card.append(
            el("h3",row.title),
            el("strong",type,"sunu-promo-discount"),
            el("p","Statut : "+status(row)),
            el("p","Boutique : #"+row.shop_id),
            el("p","Produit : "+(
                row.product_id
                    ? "#"+row.product_id
                    : "Toute la boutique"
            )),
            el("p","Code : "+(
                row.code || "Automatique"
            )),
            el("p","Debut : "+date(row.starts_at)),
            el("p","Fin : "+date(row.ends_at)),
            el("p","Utilisations : "+
                row.uses+" / "+row.max_uses),
            el("p","Limite par client : "+row.per_user),
            el("p","Minimum achat : "+
                money(row.minimum_amount,row.currency)),
            el("p","Economies clients : "+
                money(row.savings,row.currency))
        );

        if(row.status==="active"){

            card.append(action(
                "Desactiver",
                async()=>{

                    if(!confirm(
                        "Desactiver cette promotion ?"
                    )) return;

                    await api.request(
                        prefix+"/"+row.id+"/disable",
                        {method:"PATCH"}
                    );

                    await load();
                }
            ));
        }

        return card;
    }

    async function createForm(current){

        const shops=await api.request(
            "/api/seller/shops"
        );

        const products=await api.request(
            "/api/seller/products"
        );

        if(current!==generation)
            return null;

        const form=el(
            "form",
            undefined,
            "sunu-promo-form"
        );

        const fields={};

        form.append(
            el("h3","Creer une promotion")
        );

        function field(name,label,type,value){

            const input=el("input");

            input.type=type;
            input.value=value??"";

            const wrapper=el("label");

            wrapper.append(
                el("span",label),
                input
            );

            fields[name]=input;

            form.append(wrapper);

            return input;
        }

        function select(name,label,options){

            const input=el("select");

            for(const [value,text] of options){

                const option=el("option",text);

                option.value=value;

                input.append(option);
            }

            const wrapper=el("label");

            wrapper.append(
                el("span",label),
                input
            );

            fields[name]=input;

            form.append(wrapper);

            return input;
        }

        field(
            "title",
            "Nom de la promotion",
            "text"
        ).maxLength=120;

        const shop=select(
            "shopId",
            "Boutique",
            shops.filter(s=>s.status==="active")
                .map(s=>[s.id,s.name])
        );

        const currency=select(
            "currency",
            "Devise",
            [
                ["XOF","Franc CFA"],
                ["EUR","Euro"]
            ]
        );

        const product=select(
            "productId",
            "Produit concerne",
            []
        );

        const kind=select(
            "kind",
            "Type de promotion",
            [
                ["percentage","Pourcentage"],
                ["fixed","Reduction fixe par article"],
                ["free_shipping","Livraison gratuite"]
            ]
        );

        const value=field(
            "value",
            "Valeur de la reduction",
            "number",
            "20"
        );

        value.min="0";

        const code=field(
            "code",
            "Code facultatif - vide = automatique",
            "text"
        );

        code.maxLength=32;

        field(
            "minimumAmount",
            "Montant minimum achat",
            "number",
            "0"
        ).min="0";

        field(
            "maxUses",
            "Nombre maximum utilisations",
            "number",
            "100"
        ).min="1";

        field(
            "perUser",
            "Utilisations maximum par client",
            "number",
            "1"
        ).min="1";

        function localDate(timestamp){

            const d=new Date(timestamp);

            return new Date(
                d.getTime()-
                d.getTimezoneOffset()*60000
            ).toISOString().slice(0,16);
        }

        field(
            "startsAt",
            "Date et heure de debut",
            "datetime-local",
            localDate(Date.now()+60000)
        );

        field(
            "endsAt",
            "Date et heure de fin",
            "datetime-local",
            localDate(Date.now()+86400000)
        );

        function refreshProducts(){

            product.replaceChildren();

            const all=el(
                "option",
                "Toute la boutique"
            );

            all.value="";

            product.append(all);

            for(const row of products){

                if(
                    String(row.shop_id)===shop.value &&
                    row.currency===currency.value &&
                    row.status==="approved"
                ){

                    const option=el(
                        "option",
                        row.name+" - "+
                        money(row.price,row.currency)
                    );

                    option.value=row.id;

                    product.append(option);
                }
            }

            if(kind.value==="free_shipping")
                product.value="";

            product.disabled=
                kind.value==="free_shipping";
        }

        function refreshKind(){

            value.disabled=
                kind.value==="free_shipping";

            value.step=
                kind.value==="fixed" &&
                currency.value==="EUR"
                    ? "0.01"
                    : "1";

            fields.minimumAmount.step=
                currency.value==="EUR"
                    ? "0.01"
                    : "1";

            refreshProducts();
        }

        shop.addEventListener(
            "change",refreshProducts
        );

        currency.addEventListener(
            "change",refreshKind
        );

        kind.addEventListener(
            "change",refreshKind
        );

        refreshKind();

        const submit=el(
            "button",
            "Publier la promotion",
            "sunu-promo-button"
        );

        submit.type="submit";

        form.append(submit);

        form.addEventListener(
            "submit",
            async event=>{

                event.preventDefault();

                if(busy || current!==generation)
                    return;

                busy=true;
                submit.disabled=true;

                feedback.textContent="";

                try{

                    function amount(raw){

                        const n=Number(raw);

                        if(!Number.isFinite(n) || n<0)
                            throw new Error(
                                "Montant invalide"
                            );

                        const scaled=
                            currency.value==="EUR"
                                ? n*100
                                : n;

                        if(
                            Math.abs(
                                scaled-Math.round(scaled)
                            )>0.000001
                        )
                            throw new Error(
                                "Precision monetaire invalide"
                            );

                        return Math.round(scaled);
                    }

                    const body={

                        title:fields.title.value.trim(),

                        shopId:Number(shop.value),

                        productId:product.value
                            ? Number(product.value)
                            : null,

                        currency:currency.value,

                        kind:kind.value,

                        value:kind.value==="percentage"
                            ? Number(value.value)
                            : kind.value==="fixed"
                                ? amount(value.value)
                                : 0,

                        code:code.value.trim() || null,

                        minimumAmount:amount(
                            fields.minimumAmount.value
                        ),

                        maxUses:Number(
                            fields.maxUses.value
                        ),

                        perUser:Number(
                            fields.perUser.value
                        ),

                        startsAt:Math.floor(
                            new Date(
                                fields.startsAt.value
                            ).getTime()/1000
                        ),

                        endsAt:Math.floor(
                            new Date(
                                fields.endsAt.value
                            ).getTime()/1000
                        )
                    };

                    if(!confirm(
                        "Publier cette promotion ? "+
                        "La reduction sera financee "+
                        "par votre boutique."
                    )) return;

                    await api.request(prefix,{
                        method:"POST",
                        body
                    });

                    if(current!==generation)
                        return;

                    await load();

                    feedback.textContent=
                        "Promotion enregistree.";

                }catch(error){

                    if(current===generation)
                        feedback.textContent=error.message;

                }finally{

                    busy=false;
                    submit.disabled=false;
                }
            }
        );

        if(!shop.options.length){

            submit.disabled=true;

            form.append(el(
                "p",
                "Vous devez disposer d'une boutique active."
            ));
        }

        return form;
    }

    async function load(){

        const current=++generation;

        content.replaceChildren();

        feedback.textContent="Chargement...";

        try{

            const rows=await api.request(prefix);

            if(current!==generation)
                return;

            if(role==="seller"){

                const form=await createForm(current);

                if(current!==generation)
                    return;

                if(form)
                    content.append(form);
            }

            const grid=el(
                "div",
                undefined,
                "sunu-promo-grid"
            );

            for(const row of rows)
                grid.append(promotionCard(row));

            content.append(
                el("h3","Promotions enregistrees"),
                grid
            );

            if(!rows.length)
                grid.append(el(
                    "p",
                    "Aucune promotion pour le moment."
                ));

            feedback.textContent="";

        }catch(error){

            if(current===generation)
                feedback.textContent=error.message;
        }
    }

    root.insertBefore(
        action("Actualiser les promotions",load),
        content
    );

    return {root,load,clear};
};

/* SUNUSHOP_PROMOTIONS_27E */
