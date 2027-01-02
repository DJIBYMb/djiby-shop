"use strict";

const api=window.MarketplaceAPI;

const $=id=>document.getElementById(id);

let challenge=null;
let checkoutKey=null;
let checkoutBusy=false;

function message(text){
    $("message").textContent=String(text);
}

function element(tag,text,className){

    const node=document.createElement(tag);

    if(text!==undefined){
        node.textContent=String(text);
    }

    if(className){
        node.className=className;
    }

    return node;

}

function button(text,action){

    const node=element("button",text);

    node.type="button";

    node.addEventListener("click",()=>{

        Promise.resolve()
            .then(action)
            .catch(error=>message(error.message));

    });

    return node;

}

function money(amount,currency){

    const value=currency==="EUR"
        ? amount/100
        : amount;

    return new Intl.NumberFormat("fr-FR",{
        style:"currency",
        currency
    }).format(value);

}

function form(id,action){

    $(id).addEventListener("submit",async event=>{

        event.preventDefault();

        const target=event.currentTarget;

        const submit=target.querySelector("button");

        submit.disabled=true;

        try{

            await action(
                Object.fromEntries(new FormData(target))
            );

            target.reset();

        }catch(error){

            message(error.message);

        }finally{

            submit.disabled=false;

        }

    });

}

function requireConnection(){

    if(!api.connected()){

        showPage("account");

        throw new Error("Connectez-vous pour continuer.");

    }

}

async function showPage(name){

    const protectedPages=[
        "favorites","cart","orders",
        "notifications","security","seller","messaging","account-promotions"
    ];

    if(protectedPages.includes(name) && !api.connected()){

        name="account";

        message("Connectez-vous pour continuer.");

    }

    for(const page of document.querySelectorAll(".page")){

        page.hidden=page.id!==name;

    }

    window.scrollTo(0,0);

    if(name==="home"){
        await loadProducts("home-products");
    }
    if(name==="catalog") await loadProducts("catalog-products");
    if(name==="account-promotions"){
        await loadCurrentPromotions();
        $("sunu-promotion-empty").hidden =
            !$("current-promotions").hidden;
    }
    if(name==="favorites") await loadFavorites();
    if(name==="cart") { await loadCart(); await loadDeliveryPanel(); }
    if(name==="orders") { await loadOrders(); await loadClientShipments(); }
    if(name==="orders") await window.sunuClaims?.load();
    if(name==="notifications") await loadNotifications();
if(name==="messaging") await window.sunuMessaging?.open();
    if(name==="account") await loadAccount();
    if(name==="security") await loadSecurity();

}

function productCard(product){

    const card=element("article",undefined,"card");

    const imageBox=element("div",undefined,"sunu-card-gallery");
    const placeholder=element("div","Aucune photo","placeholder");

    imageBox.append(placeholder);
    card.append(imageBox);

    api.request("/api/v2/products/"+product.id+"/images")
        .then(images=>{

            if(!Array.isArray(images)) return;

            const photos=images.filter(image=>
                typeof image.url==="string" &&
                /^\/api\/v2\/images\/[0-9]+$/.test(image.url)
            ).slice(0,5);

            if(!photos.length) return;

            let index=0;

            const image=element("img");
            image.alt=product.name;
            image.loading="lazy";
            image.decoding="async";
            image.className="product-image";

            const counter=element(
                "span","","sunu-photo-counter"
            );

            counter.setAttribute("aria-live","polite");

            function display(){

                image.src=photos[index].url;

                counter.textContent=
                    (index+1)+" / "+photos.length;

            }

            image.addEventListener("error",()=>{

                imageBox.replaceChildren(
                    element("div","Photo indisponible","placeholder")
                );

            });

            imageBox.replaceChildren(image,counter);

            if(photos.length>1){

                const previous=button("‹",()=>{

                    index=(index-1+photos.length)%photos.length;
                    display();

                });

                const next=button("›",()=>{

                    index=(index+1)%photos.length;
                    display();

                });

                previous.className="sunu-photo-prev";
                next.className="sunu-photo-next";

                previous.setAttribute(
                    "aria-label","Photo precedente"
                );

                next.setAttribute(
                    "aria-label","Photo suivante"
                );

                for(const control of [previous,next]){

                    control.addEventListener("click",event=>{
                        event.stopPropagation();
                    });

                }

                imageBox.append(previous,next);

            }

            display();

        }).catch(()=>{

            placeholder.textContent="Photos indisponibles";

        });


    card.append(

        element("h3",product.name),

        element("p",product.shop_name || ""),

        element("p",product.description || ""),

        window.createSunuCatalogPrice(product),

        element("p",
            product.stock>0
                ? "En stock : "+product.stock
                : "Rupture de stock"
        )

    );

    const buy=button("Ajouter au panier",async()=>{

        requireConnection();

        const rows=await api.request("/api/v2/cart");

        const existing=rows.find(
            row=>row.productId===product.id
        );

        await api.request("/api/v2/cart/"+product.id,{

            method:"PUT",

            body:{
                quantity:(existing?.quantity || 0)+1
            }

        });

        checkoutKey=null;

        message("Produit ajouté au panier.");

    });

    buy.disabled=product.stock<1;

    card.append(buy);

    card.append(button("Ajouter aux favoris",async()=>{

        requireConnection();

        await api.request("/api/v2/favorites/"+product.id,{
            method:"PUT"
        });

        message("Produit ajouté aux favoris.");

    }));

    if(typeof window.sunuAttachProductRating==="function"){
            window.sunuAttachProductRating(card,product);
        }

        for(const child of card.children){

            if(child.tagName==="P" &&
               product.description &&
               child.textContent===String(product.description)){

                child.classList.add("sunu-card-description");

            }

        }

        return card;

}

function renderProducts(container,products){

    container.replaceChildren();

    if(!products.length){

        container.append(
            element("p","Aucun produit disponible.")
        );

        return;

    }

    for(const product of products){

        container.append(productCard(product));

    }

}

/* SUNUSHOP_STABLE_PRODUCTS_G10 */

const sunuProductSnapshotsG10=new WeakMap();
const sunuProductRequestsG10=new WeakMap();

async function loadProducts(id,q="",category=""){

    const container=$(id);

    if(!container) return;

    const requestVersion=
        (sunuProductRequestsG10.get(container)||0)+1;

    sunuProductRequestsG10.set(container,requestVersion);

    const params=new URLSearchParams({q,category});

    const products=await api.request(
        "/api/v2/search?"+params
    );

    if(sunuProductRequestsG10.get(container)!==requestVersion){
        return;
    }

    const snapshot=JSON.stringify(products);

    const previous=sunuProductSnapshotsG10.get(container);

    if(previous &&
       previous.snapshot===snapshot &&
       previous.nodes.length===container.childNodes.length &&
       previous.nodes.every(
           (node,index)=>node===container.childNodes[index]
       )){
        return;
    }

    renderProducts(container,products);

    sunuProductSnapshotsG10.set(container,{
        snapshot,
        nodes:Array.from(container.childNodes)
    });
}

async function loadCurrentPromotions(){

    const section=$("current-promotions");

    const container=$("promotion-products");

    try{

        const products=await api.request(
            "/api/v3/catalog/promotions"
        );

        section.hidden=!products.length;

        renderProducts(container,products);

    }catch{

        section.hidden=true;

        container.replaceChildren();
    }
}

async function loadFavorites(){

    const rows=await api.request("/api/v2/favorites");

    renderProducts($("favorite-products"),rows);

    [...$("favorite-products").querySelectorAll(".card")]
        .forEach((card,index)=>{

            card.append(button("Retirer",async()=>{

                await api.request(
                    "/api/v2/favorites/"+rows[index].id,
                    {method:"DELETE"}
                );

                await loadFavorites();

            }));

        });

}

async function loadCart(){

    const rows=await api.request("/api/v2/cart");

    $("cart-items").replaceChildren();
    $("cart-totals").replaceChildren();

    const totals=new Map();

    let available=rows.length>0;

    for(const row of rows){

        const item=element("article",undefined,"item");

        if(!row.product){

            available=false;

            item.append(element("p","Produit indisponible"));

        }else{

            const p=row.product;

            if(row.quantity>p.stock){
                available=false;
            }

            item.append(

                element("h3",p.name),

                element("p",money(p.price,p.currency)),

                element("p","Quantité : "+row.quantity),

                button("+",async()=>{

                    await api.request(
                        "/api/v2/cart/"+row.productId,
                        {
                            method:"PUT",
                            body:{quantity:row.quantity+1}
                        }
                    );

                    checkoutKey=null;

                    await loadCart();

                }),

                button("-",async()=>{

                    if(row.quantity<=1) return;

                    await api.request(
                        "/api/v2/cart/"+row.productId,
                        {
                            method:"PUT",
                            body:{quantity:row.quantity-1}
                        }
                    );

                    checkoutKey=null;

                    await loadCart();

                })

            );

            totals.set(
                p.currency,
                (totals.get(p.currency)||0)+p.price*row.quantity
            );

        }

        item.append(button("Supprimer",async()=>{

            await api.request(
                "/api/v2/cart/"+row.productId,
                {method:"DELETE"}
            );

            checkoutKey=null;

            await loadCart();

        }));

        $("cart-items").append(item);

    }

    for(const [currency,total] of totals){

        $("cart-totals").append(
            element("h3","Total : "+money(total,currency))
        );

    }

    if(!rows.length){

        $("cart-items").append(
            element("p","Votre panier est vide.")
        );

    }

    $("checkout").disabled=!available || checkoutBusy;

}

$("checkout").addEventListener("click",()=>{
submitDeliveryOrder().catch(error=>message(error.message));
});

async function loadOrders(){

    const rows=await api.request("/api/v2/orders");

    $("order-items").replaceChildren();

    if(!rows.length){

        $("order-items").append(
            element("p","Aucune commande.")
        );

    }

    /* SUNUSHOP_UNIQUE_REVIEW_G9 */

    const reviewProducts=new Set();

    for(const row of rows){

        const item=element("article",undefined,"item");

        item.append(

            element("h3",row.name),

            element("p","Commande n° "+row.order_id),

            element("p","Quantité : "+row.quantity),

            element("p",money(
                row.unit_price*row.quantity,row.currency
            )),

            element("p","Statut : "+row.fulfillment)

        );

        if(row.tracking_number){

            item.append(element(
                "p","Suivi : "+row.tracking_number
            ));

        }

        if(false && row.fulfillment==="shipped"){

            item.append(button("Confirmer la réception",async()=>{

                if(!confirm("Avez-vous réellement reçu ce produit ?")){
                    return;
                }

                await api.request(
                    "/api/v2/items/"+row.id+"/confirm-delivery",
                    {method:"POST"}
                );

                await loadOrders();

            }));

        }


        /* SUNUSHOP_ORDER_REVIEWS_G9 */

        if(
            row.fulfillment==="delivered" &&
            Number.isSafeInteger(Number(row.product_id)) &&
            Number(row.product_id)>0 &&
            !reviewProducts.has(Number(row.product_id))
        ){

            reviewProducts.add(Number(row.product_id));

            const reviewBox=element("div");
            reviewBox.className="sunu-order-review-g9";
            reviewBox.hidden=true;

            const rating=document.createElement("select");
            rating.setAttribute("aria-label","Votre note");

            for(let n=5;n>=1;n--){
                const option=document.createElement("option");
                option.value=String(n);
                option.textContent=n+" / 5";
                rating.append(option);
            }

            const comment=document.createElement("textarea");
            comment.maxLength=1000;
            comment.rows=3;
            comment.placeholder="Votre commentaire";
            comment.setAttribute("aria-label","Votre commentaire");

            const status=element("p");
            status.setAttribute("role","status");

            /* SUNUSHOP_REVIEW_PREFILL_G9 */

            let savedRating=
                Number.isInteger(Number(row.review_rating)) &&
                Number(row.review_rating)>=1 &&
                Number(row.review_rating)<=5
                    ? Number(row.review_rating)
                    : null;

            let savedComment=
                typeof row.review_comment==="string"
                    ? row.review_comment
                    : "";

            rating.value=String(savedRating || 5);
            comment.value=savedComment;

            let reviewBusy=false;

            const toggle=button(
                savedRating ? "Modifier mon avis" : "Donner mon avis",
                async()=>{
                requireConnection();
                if(reviewBusy) return;

                if(reviewBox.hidden){
                    rating.value=String(savedRating || 5);
                    comment.value=savedComment;
                    status.textContent="";
                }

                reviewBox.hidden=!reviewBox.hidden;
            });

            const publish=button("Publier mon avis",async()=>{

                if(reviewBusy) return;

                requireConnection();

                if(!item.isConnected || $("orders").hidden){
                    return;
                }

                const submittedRating=Number(rating.value);
                const submittedComment=comment.value.trim();

                reviewBusy=true;
                publish.disabled=true;
                rating.disabled=true;
                comment.disabled=true;

                try{

                    await api.request(
                        "/api/v2/products/"+Number(row.product_id)+"/reviews",
                        {
                            method:"POST",
                            body:{
                                rating:submittedRating,
                                comment:submittedComment
                            }
                        }
                    );

                    if(!item.isConnected) return;

                    status.textContent="Votre avis a été enregistré.";
                    savedRating=submittedRating;
                    savedComment=submittedComment;

                    rating.value=String(savedRating);
                    comment.value=savedComment;

                    toggle.textContent="Modifier mon avis";

                }catch(error){

                    if(item.isConnected){
                        status.textContent=error.message;
                    }

                }finally{

                    reviewBusy=false;
                    publish.disabled=false;
                    rating.disabled=false;
                    comment.disabled=false;

                }

            });

            const cancel=button("Fermer",async()=>{

                if(reviewBusy) return;

                rating.value=String(savedRating || 5);
                comment.value=savedComment;
                status.textContent="";
                reviewBox.hidden=true;

            });

            reviewBox.append(
                element("strong","Votre avis sur ce produit"),
                rating,
                comment,
                publish,
                cancel,
                status
            );

            item.append(toggle,reviewBox);

        }

        /* FIN SUNUSHOP_ORDER_REVIEWS_G9 */

        $("order-items").append(item);

    }

}

async function loadNotifications(){

    const rows=await api.request("/api/v2/notifications");

    $("notification-items").replaceChildren();

    for(const row of rows){

        const item=element("article",undefined,"item");

        item.append(element("p",row.message));

        if(!row.is_read){

            item.append(button("Marquer comme lu",async()=>{

                await api.request(
                    "/api/v2/notifications/"+row.id,
                    {method:"PATCH"}
                );

                await loadNotifications();

            }));

        }

        $("notification-items").append(item);

    }

}

async function loadAccount(){

    $("connected-account").hidden=true;
    $("guest-account").hidden=api.connected();

    if(!api.connected()) return;

    const profile=await api.request("/api/auth/me");

    if(!api.connected()) return;

    $("connected-account").hidden=false;
    $("guest-account").hidden=true;

    $("profile-name").textContent=
        profile.firstName+" "+profile.lastName;

    $("profile-email").textContent=profile.email;

    window.sunuAccountCounters?.refresh();

}

/* SUNUSHOP_AUTH_JOURNEY_41N2 */

function clearSession(){
    window.djibyCommercial?.close();


    api.clearToken();
    window.sunuAccountCounters?.reset();

    challenge=null;
    checkoutKey=null;

    $("mfa-qr").removeAttribute("src");
    $("mfa-enrollment").hidden=true;

    $("mfa-login-form").hidden=true;

    $("profile-name").textContent="";
    $("profile-email").textContent="";

    for(const id of [

        "cart-items","cart-totals","favorite-products",
        "order-items","notification-items",
        "sessions","login-history","mfa-status",
        "recovery-codes"

    ]){

        $(id).replaceChildren();

    }

    $("recovery-codes").hidden=true;

}

$("logout").addEventListener("click",async()=>{

    try{

        await api.request("/api/auth/logout",{
            method:"POST"
        });

        clearSession();

        await showPage("account");

        message("Déconnexion réussie.");

    }catch(error){

        message(error.message);

    }

});

async function loadSecurity(){

    const status=await api.request("/api/auth/mfa/status");

    $("mfa-status").textContent=status.enabled
        ? "Double authentification activée."
        : "Double authentification désactivée.";

    $("mfa-setup-form").hidden=status.enabled;

    const sessions=await api.request("/api/auth/sessions");

    $("sessions").replaceChildren();

    for(const session of sessions){

        const item=element("article",undefined,"item");

        item.append(element(
            "p",
            session.device_name || "Appareil inconnu"
        ));

        item.append(button("Déconnecter",async()=>{

            await api.request("/api/auth/sessions/"+session.id,{
                method:"DELETE"
            });

            if(session.current){

                clearSession();

                await showPage("account");

            }else{

                await loadSecurity();

            }

        }));

        $("sessions").append(item);

    }

    const history=await api.request("/api/auth/history");

    $("login-history").replaceChildren();

    for(const event of history){

        $("login-history").append(element(
            "p",
            event.event+" — "+
            new Date(event.created_at*1000).toLocaleString("fr-FR"),
            "item"
        ));

    }

}

form("mfa-setup-form",async body=>{

    const result=await api.request("/api/auth/mfa/setup",{
        method:"POST",body
    });

    if(!/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(result.qr)){

        throw new Error("QR Code invalide");

    }

    $("mfa-qr").src=result.qr;

    $("mfa-enrollment").hidden=false;

});

form("mfa-confirm-form",async body=>{

    const result=await api.request("/api/auth/mfa/confirm",{
        method:"POST",body
    });

    clearSession();

    const container=$("recovery-codes");

    container.hidden=false;

    container.append(element(
        "h2","Conservez vos codes de récupération"
    ));

    for(const code of result.recoveryCodes || []){

        container.append(element("p",code));

    }

    container.append(button("Codes conservés",async()=>{

        container.replaceChildren();
        container.hidden=true;

        await showPage("account");

    }));

    message("Double authentification activée. Reconnexion nécessaire.");

});

form("change-password-form",async body=>{

    await api.request("/api/auth/password/change",{
        method:"POST",body
    });

    clearSession();

    await showPage("account");

    message("Mot de passe modifié. Reconnectez-vous.");

});

$("revoke-all").addEventListener("click",async()=>{

    if(!confirm("Déconnecter tous les appareils ?")) return;

    try{

        await api.request("/api/auth/sessions",{
            method:"DELETE"
        });

        clearSession();

        await showPage("account");

    }catch(error){

        message(error.message);

    }

});

form("seller-form",async body=>{

    await api.request("/api/seller",{
        method:"POST",body
    });

    message("Demande vendeur enregistrée.");

});

document.addEventListener("click",event=>{

    const page=event.target.closest("[data-page]");

    if(page){

        showPage(page.dataset.page)
            .catch(error=>message(error.message));

    }

    const category=event.target.closest("[data-category]");

    if(category){

        showPage("catalog")
            .then(()=>loadProducts(
                "catalog-products","",category.dataset.category
            ))
            .catch(error=>message(error.message));

    }

});

$("search-form").addEventListener("submit",event=>{

    event.preventDefault();

    showPage("catalog")
        .then(()=>loadProducts(
            "catalog-products",$("search").value
        ))
        .catch(error=>message(error.message));

});

window.addEventListener("session-expired",()=>{

    clearSession();

    showPage("account")
        .catch(()=>{});

    message("Session expirée. Reconnectez-vous.");

});

const initialAccountPage=
    new URLSearchParams(location.search).get("page")==="account";

api.restoreSession()
    .catch(()=>false)
    .then(()=>showPage(initialAccountPage?"account":"home"))
    .catch(error=>message(error.message));
/* SUNUSHOP_CLAIMS_26F */

/* SUNUSHOP_PROMOTIONS_27F2 */
