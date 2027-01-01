
/* SUNUSHOP_PUBLIC_SHOPS_30D1 */

(function(){

    "use strict";

    const $=id=>document.getElementById(id);

    let products=[];

    function node(tag,text,className){

        const element=document.createElement(tag);

        if(text!==undefined){

            element.textContent=String(text);
        }

        if(className){

            element.className=className;
        }

        return element;
    }

    function validId(value){

        return /^[1-9][0-9]*$/.test(String(value)) &&
            Number.isSafeInteger(Number(value));
    }

    async function request(url){

        const response=await fetch(url,{
            credentials:"same-origin",
            cache:"no-store"
        });

        if(!response.ok){

            throw new Error(
                "HTTP "+response.status
            );
        }

        return response.json();
    }

    function money(value,currency){

        if(!Number.isFinite(Number(value))){

            return "Prix indisponible";
        }

        if(!["EUR","XOF"].includes(currency)){

            return "Prix indisponible";
        }

        return new Intl.NumberFormat("fr-FR",{
            style:"currency",
            currency
        }).format(
            currency==="EUR"
                ? Number(value)/100
                : Number(value)
        );
    }

    function shopLink(id){

        return "/client/shop.html?shop="+
            encodeURIComponent(id);
    }

    function shopImage(image,id,kind){

        if(!validId(id)) return;

        image.addEventListener("load",()=>{

            image.hidden=false;

        },{once:true});

        image.addEventListener("error",()=>{

            image.hidden=true;

        },{once:true});

        image.src="/api/v3/shops/"+
            id+"/images/"+kind;
    }

    function shopName(product){

        return String(
            product.shop_name ||
            "Boutique "+product.shop_id
        );
    }

    function publicProduct(product){

        return product &&
            validId(product.id) &&
            validId(product.shop_id);
    }

    function directory(rows){

        const groups=new Map();

        for(const product of rows){

            const id=String(product.shop_id);

            if(!groups.has(id)){

                groups.set(id,{
                    id,
                    name:shopName(product),
                    count:0
                });
            }

            groups.get(id).count++;
        }

        const container=$("directory-list");

        container.replaceChildren();

        for(const shop of groups.values()){

            const card=node(
                "article",
                undefined,
                "directory-card"
            );

            const logo=node("img");

            logo.alt="Logo de "+shop.name;
            logo.hidden=true;

            shopImage(logo,shop.id,"logo");

            const link=node(
                "a",
                "Visiter la boutique",
                "shop-button"
            );

            link.href=shopLink(shop.id);

            card.append(
                logo,
                node("h2",shop.name),
                node(
                    "p",
                    shop.count+" produit(s) dans le catalogue"
                ),
                link
            );

            container.append(card);
        }

        if(!groups.size){

            container.append(node(
                "p",
                "Aucune boutique avec des produits publics."
            ));
        }

        $("shop-directory").hidden=false;
    }

    function productCard(product){

        const card=node(
            "article",
            undefined,
            "product-card"
        );

        const image=node("img");

        image.alt=String(
            product.name || "Produit"
        );

        image.loading="lazy";

        const placeholder=node(
            "div",
            "Photo indisponible",
            "product-placeholder"
        );

        image.hidden=true;

        image.addEventListener("load",()=>{

            image.hidden=false;
            placeholder.hidden=true;

        },{once:true});

        image.addEventListener("error",()=>{

            image.hidden=true;
            placeholder.hidden=false;

        },{once:true});

        const gallery=node("div",undefined,"sunu-card-gallery");

        gallery.append(placeholder);

        image.loading="lazy";
        image.decoding="async";

        let photos=[];
        let position=0;

        const counter=node(
            "span","","sunu-photo-counter"
        );

        counter.setAttribute("aria-live","polite");

        function validPhoto(url){
            return typeof url==="string" &&
                /^\/api\/v2\/images\/[0-9]+$/.test(url);
        }

        function displayPhoto(){

            if(!photos.length) return;

            image.hidden=false;
            placeholder.hidden=true;

            image.src=photos[position];

            counter.textContent=
                (position+1)+" / "+photos.length;

        }

        function control(label,className,step){

            const button=node("button",label,className);

            button.type="button";

            button.setAttribute(
                "aria-label",
                step<0 ? "Photo precedente" : "Photo suivante"
            );

            button.addEventListener("click",event=>{

                event.stopPropagation();

                position=
                    (position+step+photos.length)%photos.length;

                displayPhoto();

            });

            return button;
        }

        image.addEventListener("error",()=>{

            image.hidden=true;
            placeholder.hidden=false;
            placeholder.textContent="Photo indisponible";

        });

        image.addEventListener("load",()=>{

            image.hidden=false;
            placeholder.hidden=true;

        });

        image.hidden=true;

        gallery.append(image,counter);

        counter.hidden=true;

        request(
            "/api/v2/products/"+product.id+"/images"
        ).then(images=>{

            if(!Array.isArray(images)) return;

            photos=[...new Set(
                images.map(item=>item?.url)
                    .filter(validPhoto)
            )].slice(0,5);

            if(!photos.length) return;

            counter.hidden=false;

            if(photos.length>1){

                gallery.append(
                    control("‹","sunu-photo-prev",-1),
                    control("›","sunu-photo-next",1)
                );

            }

            displayPhoto();

        }).catch(()=>{

            if(validPhoto(product.image_url)){

                photos=[product.image_url];
                displayPhoto();

            }else{

                placeholder.textContent=
                    "Photos indisponibles";

            }

        });

        card.append(
            gallery,
            node("h3",product.name || "Produit")
        );


        const offer=product.promotion;

        const discounted=Boolean(
            offer &&
            Number.isFinite(Number(offer.finalPrice)) &&
            Number(offer.finalPrice)>=0 &&
            Number(offer.finalPrice)<Number(product.price) &&
            Number(offer.endsAt)>Date.now()/1000
        );

        if(discounted){

            card.append(
                node(
                    "span",
                    "Promotion",
                    "promotion-badge"
                ),
                node(
                    "del",
                    money(
                        product.price,
                        product.currency
                    ),
                    "old-price"
                ),
                node(
                    "p",
                    money(
                        offer.finalPrice,
                        product.currency
                    ),
                    "price"
                ),
                node(
                    "small",
                    "Conditions confirmees dans le panier."
                )
            );

        }else{

            card.append(node(
                "p",
                money(
                    product.price,
                    product.currency
                ),
                "price"
            ));
        }

        const stock=Number(product.stock);

        if(Number.isFinite(stock)){

            card.append(node(
                "p",
                stock>0
                    ? "Disponible"
                    : "Indisponible",
                stock>0
                    ? "available"
                    : "unavailable"
            ));
        }

        const link=node(
            "a",
            "Voir le produit",
            "shop-button"
        );

        link.href="/client/?product="+encodeURIComponent(product.id);

        card.append(link);

        if(typeof window.sunuAttachProductRating==="function"){
            window.sunuAttachProductRating(card,product);
        }

        return card;
    }

    function render(){

        const query=$("shop-search")
            .value.trim().toLowerCase();

        const category=$("shop-category").value;

        const sort=$("shop-sort").value;

        let rows=products.filter(product=>{

            const text=[
                product.name,
                product.description,
                product.category
            ].join(" ").toLowerCase();

            return (!query || text.includes(query)) &&
                (!category ||
                    product.category===category);
        });

        if(sort==="name"){

            rows.sort((a,b)=>
                String(a.name).localeCompare(
                    String(b.name),"fr"
                )
            );

        }else if(sort==="available"){

            rows=rows.filter(product=>
                Number(product.stock)>0
            );

        }else if(sort==="promotion"){

            rows=rows.filter(product=>
                product.promotion &&
                Number(product.promotion.endsAt)>
                    Date.now()/1000
            );
        }

        const container=$("shop-products");

        container.replaceChildren();

        $("result-count").textContent=
            rows.length+" produit(s)";

        for(const product of rows.slice(0,60)){

            container.append(productCard(product));
        }

        if(rows.length>60){

            container.append(node(
                "p",
                "Affichage des 60 premiers produits. "+
                "Affinez votre recherche."
            ));
        }

        if(!rows.length){

            container.append(node(
                "p",
                "Aucun produit correspondant."
            ));
        }
    }

    async function openShop(id,rows){

        products=rows.filter(product=>
            String(product.shop_id)===String(id)
        );

        if(!products.length){

            $("shop-status").textContent=
                "Boutique absente du catalogue public.";

            return;
        }

        const first=products[0];

        const name=shopName(first);

        $("shop-name").textContent=name;

        $("shop-count").textContent=
            products.length+" produit(s) dans le catalogue";

        document.title=name+" - SunuShop";

        shopImage($("shop-logo"),id,"logo");
        shopImage($("shop-banner"),id,"banner");

        if(typeof first.shop_description==="string" &&
           first.shop_description.trim()){

            $("shop-description").textContent=
                first.shop_description;

            $("shop-description").hidden=false;
        }

        const categories=[...new Set(
            products.map(product=>product.category)
                .filter(value=>
                    typeof value==="string" && value
                )
        )].sort();

        for(const category of categories){

            const option=node("option",category);

            option.value=category;

            $("shop-category").append(option);
        }

        $("shop-search").addEventListener(
            "input",render
        );

        $("shop-category").addEventListener(
            "change",render
        );

        $("shop-sort").addEventListener(
            "change",render
        );

        $("shop-view").hidden=false;

        render();

        request(
            "/api/v3/shops/"+id+"/pickup"
        ).then(settings=>{

            if(settings.enabled){

                $("pickup-status").textContent=[
                    "Retrait propose par la boutique.",
                    settings.address,
                    settings.opening_hours
                ].filter(Boolean).join(" ");

            }else{

                $("pickup-status").textContent=
                    "Retrait non propose actuellement.";
            }

        }).catch(()=>{

            $("pickup-status").textContent=
                "Informations de retrait indisponibles.";
        });
    }

    async function initialize(){

        try{

            const result=await request(
                "/api/v2/search"
            );

            if(!Array.isArray(result)){

                throw new Error(
                    "Format du catalogue non reconnu."
                );
            }

            const rows=result.filter(publicProduct);

            const id=new URLSearchParams(
                location.search
            ).get("shop");

            $("shop-status").textContent="";

            if(id!==null){

                if(!validId(id)){

                    $("shop-status").textContent=
                        "Identifiant de boutique invalide.";

                    return;
                }

                await openShop(id,rows);

            }else{

                directory(rows);
            }

        }catch(error){

            $("shop-status").textContent=
                "Impossible de charger le catalogue. "+
                "Veuillez reessayer dans quelques instants.";
        }
    }

    initialize();

})();
