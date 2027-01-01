"use strict";

(()=>{
    let currentProduct=null;
    let opening=0;
    let adding=false;

    function validImage(url){

        return typeof url==="string" &&
            /^\/api\/v2\/images\/[0-9]+$/.test(url);

    }

    function displayImage(url){

        if(!validImage(url)) return;

        const image=element("img");

        image.src=url;
        image.alt=currentProduct?.name || "Produit";
        image.className="detail-main-image";

        const zoom=button("Agrandir la photo",()=>{

            $("zoomed-product-image").src=url;

            $("product-image-dialog").showModal();

        });

        image.addEventListener("click",()=>{

            $("zoomed-product-image").src=url;

            $("product-image-dialog").showModal();

        });

        $("detail-image-container").replaceChildren(
            image,zoom
        );

    }

    async function loadGallery(productId,version){

        const images=await api.request(
            "/api/v2/products/"+productId+"/images"
        );

        if(version!==opening) return;

        const gallery=$("detail-gallery");

        gallery.replaceChildren();

        const valid=images
            .filter(image=>validImage(image.url))
            .slice(0,5);

        if(!valid.length){

            $("detail-image-container").replaceChildren(
                element("div","Aucune photo","placeholder")
            );

            return;

        }

        displayImage(valid[0].url);

        for(const image of valid){

            const thumbnail=element("img");

            thumbnail.src=image.url;
            thumbnail.alt="Photo du produit";

            const control=button("",()=>{

                displayImage(image.url);

            });

            control.setAttribute(
                "aria-label","Afficher cette photo"
            );

            control.append(thumbnail);

            gallery.append(control);

        }

    }

    async function loadReviews(productId,version){

        const reviews=await api.request(
            "/api/v2/products/"+productId+"/reviews"
        );

        if(version!==opening) return;

        const container=$("detail-reviews");

        container.replaceChildren();

        if(!reviews.length){

            $("detail-rating").textContent="Aucun avis.";

            return;

        }

        const average=reviews.reduce(
            (sum,review)=>sum+Number(review.rating),0
        )/reviews.length;

        $("detail-rating").textContent=
            average.toFixed(1)+" / 5 — "+
            reviews.length+" avis";

        for(const review of reviews){

            const item=element(
                "article",undefined,"item"
            );

            const rating=Math.max(
                0,Math.min(5,Number(review.rating)||0)
            );

            item.append(

                element(
                    "strong",
                    review.first_name || "Acheteur"
                ),

                element(
                    "p",
                    "★".repeat(rating)+
                    "☆".repeat(5-rating),
                    "review-stars"
                ),

                element("p",review.comment || "")

            );

            container.append(item);

        }

    }

    async function openProduct(product){
        loadRelatedProducts(product);

        const version=++opening;

        currentProduct=product;

        $("detail-name").textContent=product.name;

        $("detail-shop").textContent=
            "Vendeur : "+(product.shop_name || "SunuShop");

        /* SUNUSHOP_DETAIL_PRICE_40I */

        const priceContainer=$("detail-price");

        priceContainer.replaceChildren();

        const originalPrice=Number(product.price);
        const promotion=product.promotion;
        const finalPrice=Number(promotion?.finalPrice);

        const activePromotion=Boolean(
            promotion &&
            Number.isFinite(originalPrice) &&
            originalPrice>0 &&
            Number.isFinite(finalPrice) &&
            finalPrice>=0 &&
            finalPrice<originalPrice &&
            Number(promotion.endsAt)>Date.now()/1000
        );

        if(activePromotion){

            const previous=document.createElement("del");

            previous.className="sunu-detail-old-price";
            previous.textContent=money(
                originalPrice,product.currency
            );

            const current=document.createElement("span");

            current.className="sunu-detail-current-price";
            current.textContent=money(
                finalPrice,product.currency
            );

            const discount=document.createElement("span");

            discount.className="sunu-detail-discount";

            const percent=Math.floor(
                (originalPrice-finalPrice)/originalPrice*100
            );

            discount.textContent=percent>0
                ? "-"+percent+"%"
                : "Promotion";

            const conditions=document.createElement("small");

            conditions.className="sunu-detail-price-note";
            conditions.textContent=
                "Conditions confirmees dans le panier.";

            priceContainer.append(
                previous,current,discount,conditions
            );

        }else{

            priceContainer.textContent=money(
                product.price,product.currency
            );

        }

        $("detail-stock").textContent=
            product.stock>0
                ? "Disponible : "+product.stock
                : "Rupture de stock";

        $("detail-description").textContent=
            product.description || "Aucune description.";

        $("detail-quantity").value=1;

        $("detail-quantity").max=
            Math.max(1,Math.min(100,product.stock));

        $("detail-add-cart").disabled=
            adding || product.stock<1;

        $("detail-gallery").replaceChildren();

        $("detail-image-container").replaceChildren(
            element("div","Chargement...","placeholder")
        );

        $("detail-rating").textContent="Chargement...";

        $("detail-reviews").replaceChildren();

        $("detail-review-form").reset();

        await showPage("product-detail");

        const results=await Promise.allSettled([

            loadGallery(product.id,version),

            loadReviews(product.id,version)

        ]);

        if(version!==opening) return;

        if(results[0].status==="rejected"){

            $("detail-image-container").replaceChildren(
                element("p","Photos indisponibles.")
            );

        }

        if(results[1].status==="rejected"){

            $("detail-rating").textContent=
                "Avis temporairement indisponibles.";

        }

    }


    const contactSeller=document.createElement("button");

    contactSeller.type="button";
    contactSeller.textContent="Contacter le vendeur";
    contactSeller.className="sunu-contact-seller";

    $("detail-add-cart").after(contactSeller);

    contactSeller.addEventListener("click",async()=>{

        if(!currentProduct) return;

        contactSeller.disabled=true;

        try{

            requireConnection();

            const result=await api.request(
                "/api/v3/messaging/conversations",{
                    method:"POST",
                    body:{productId:currentProduct.id}
                }
            );

            await showPage("messaging");
            await window.sunuMessaging.select(result.id);

        }catch(error){

            message(error.message);

        }finally{

            contactSeller.disabled=false;
        }
    });

    $("detail-add-cart").addEventListener(

        "click",async()=>{

        if(adding || !currentProduct) return;

        const product=currentProduct;

        adding=true;

        $("detail-add-cart").disabled=true;

        try{

            requireConnection();

            const quantity=Number(
                $("detail-quantity").value
            );

            if(!Number.isInteger(quantity) ||
               quantity<1 ||
               quantity>Math.min(100,product.stock)){

                throw new Error("Quantité invalide.");

            }

            const rows=await api.request("/api/v2/cart");

            const existing=rows.find(
                row=>row.productId===product.id
            );

            const total=(existing?.quantity || 0)+quantity;

            if(total>Math.min(100,product.stock)){

                throw new Error("Stock disponible insuffisant.");

            }

            await api.request(
                "/api/v2/cart/"+product.id,{

                    method:"PUT",

                    body:{quantity:total}

                }
            );

            checkoutKey=null;

            message("Produit ajouté au panier.");

        }catch(error){

            message(error.message);

        }finally{

            adding=false;

            $("detail-add-cart").disabled=
                !currentProduct || currentProduct.stock<1;

        }

    });

    $("detail-add-favorite").addEventListener(
        "click",async()=>{

        try{

            requireConnection();

            if(!currentProduct) return;

            await api.request(
                "/api/v2/favorites/"+currentProduct.id,
                {method:"PUT"}
            );

            message("Produit ajouté aux favoris.");

        }catch(error){

            message(error.message);

        }

    });

    form("detail-review-form",async body=>{

        requireConnection();

        if(!currentProduct){

            throw new Error("Produit introuvable.");

        }

        const productId=currentProduct.id;
        const version=opening;

        await api.request(
            "/api/v2/products/"+productId+"/reviews",{

                method:"POST",

                body:{

                    rating:Number(body.rating),

                    comment:body.comment

                }

            }
        );

        message("Votre avis a été enregistré.");

        await loadReviews(productId,version);

    });

    $("close-image-dialog").addEventListener(
        "click",()=>{

        $("product-image-dialog").close();

    });

    $("product-image-dialog").addEventListener(
        "close",()=>{

        $("zoomed-product-image").removeAttribute("src");

    });

    /* SUNUSHOP_DIRECT_PRODUCT_40H */

    async function openRequestedProduct(){

        const requested=new URLSearchParams(
            window.location.search
        ).get("product");

        if(requested===null) return;

        if(!/^[1-9][0-9]*$/.test(requested) ||
           !Number.isSafeInteger(Number(requested))){

            message("Identifiant de produit invalide.");
            return;

        }

        try{

            const rows=await api.request("/api/v2/search");

            if(!Array.isArray(rows)){
                throw new Error("Catalogue indisponible.");
            }

            const selected=rows.find(product=>
                String(product.id)===requested
            );

            if(!selected){

                message(
                    "Ce produit est actuellement indisponible."
                );

                return;

            }

            await openProduct(selected);

        }catch(error){

            message(error.message);

        }

    }

    if(document.readyState==="loading"){

        document.addEventListener(
            "DOMContentLoaded",
            openRequestedProduct,
            {once:true}
        );

    }else{

        openRequestedProduct();

    }


    /* SUNUSHOP_RELATED_PRODUCTS_40J */

    let relatedVersion=0;

    async function loadRelatedProducts(product){

        const version=++relatedVersion;

        const detail=$("product-detail");

        if(!detail) return;

        let section=$("sunu-related-section");

        if(!section){

            section=document.createElement("section");
            section.id="sunu-related-section";
            section.hidden=true;

            const title=document.createElement("h2");

            title.textContent="Vous aimerez aussi";

            const grid=document.createElement("div");

            grid.id="sunu-related-products";
            grid.className="products";

            section.append(title,grid);
            detail.append(section);

        }

        const grid=$("sunu-related-products");

        section.hidden=true;
        grid.replaceChildren();

        try{

            const rows=await api.request("/api/v2/search");

            if(version!==relatedVersion) return;

            if(!Array.isArray(rows)) return;

            if(!currentProduct ||
               String(currentProduct.id)!==String(product.id)){
                return;
            }

            const candidates=rows.filter(item=>

                String(item.id)!==String(product.id) &&
                Number(item.stock)>0

            );

            function score(item){

                let points=0;

                if(product.category &&
                   item.category===product.category){
                    points+=10;
                }

                if(product.shop_id &&
                   String(item.shop_id)===String(product.shop_id)){
                    points+=5;
                }

                return points;
            }

            const related=candidates
                .filter(item=>score(item)>0)
                .sort((a,b)=>score(b)-score(a))
                .slice(0,8);

            for(const item of related){

                grid.append(productCard(item));

            }

            section.hidden=related.length===0;

        }catch(error){

            if(version===relatedVersion){
                section.hidden=true;
            }

        }

    }

    const originalProductCard=productCard;

    productCard=function(product){

        const card=originalProductCard(product);

        card.append(button("Voir le produit",()=>{

            return openProduct(product);

        }));

        return card;

    };

    // Rafraichit les cartes deja affichees au chargement.

    if(!$("home").hidden){

        loadProducts("home-products")
            .catch(error=>message(error.message));

    }

})();