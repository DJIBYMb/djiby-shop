"use strict";

const api=window.SellerAPI;
const $=id=>document.getElementById(id);

let challenge=null;
let approved=false;
let sunuFinanceGeneration=0;

function message(text){
    $("message").textContent=String(text);
}

function el(tag,text,className){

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

    const node=el("button",text);

    node.type="button";

    node.addEventListener("click",async()=>{

        node.disabled=true;

        try{
            await action();
        }catch(error){
            message(error.message);
        }finally{
            node.disabled=false;
        }

    });

    return node;

}

function bindForm(id,action){

    $(id).addEventListener("submit",async event=>{

        event.preventDefault();

        const form=event.currentTarget;

        const submit=form.querySelector(
            'button[type="submit"],button:not([type]),input[type="submit"]'
        );

        if(!submit || submit.disabled)return;

        submit.disabled=true;

        try{

            await action(
                Object.fromEntries(new FormData(form))
            );

            form.reset();

        }catch(error){

            message(error.message);

        }finally{

            submit.disabled=false;

        }

    });

}

function money(amount,currency){

    return new Intl.NumberFormat("fr-FR",{
        style:"currency",
        currency
    }).format(
        currency==="EUR"
            ? Number(amount)/100
            : Number(amount)
    );

}

function minorUnits(value,currency){

    const text=String(value).trim();

    if(currency==="EUR"){

        if(!/^\d+(\.\d{1,2})?$/.test(text)){
            throw new Error("Montant en euros invalide.");
        }

        const [whole,fraction=""]=text.split(".");

        const amount=Number(whole)*100+
            Number(fraction.padEnd(2,"0"));

        if(!Number.isSafeInteger(amount) || amount<=0){
            throw new Error("Montant invalide.");
        }

        return amount;

    }

    if(currency!=="XOF" || !/^\d+$/.test(text)){

        throw new Error(
            "Le montant FCFA doit être un nombre entier."
        );

    }

    const amount=Number(text);

    if(!Number.isSafeInteger(amount) || amount<=0){
        throw new Error("Montant invalide.");
    }

    return amount;

}

function empty(container,text){

    container.replaceChildren(
        el("p",text)
    );

}

function card(title){

    const node=el("article",undefined,"card");

    node.append(el("h3",title));

    return node;

}

function resetWorkspace(){
    sunuFinanceGeneration++;
    window.djibyCommercial?.close();


    approved=false;
    challenge=null;

    api.clear();

    $("authentication").hidden=false;
    $("workspace").hidden=true;
    $("seller-status").hidden=true;
    $("logout").hidden=true;
    $("mfa-form").hidden=true;

    for(const id of [

        "dashboard-stats","shop-list","product-list",
        "order-list","balance-list","withdrawal-list",
        "notification-list","product-shop"

    ]){

        $(id).replaceChildren();

    }

    $("seller-name").textContent="Mon espace";

    for(const form of document.querySelectorAll("form")){
        form.reset();
    }

}

async function loadIdentity(){

    const data=await api.request("/api/me");

    $("authentication").hidden=true;
    $("logout").hidden=false;

    approved=data.seller?.status==="approved";

    $("workspace").hidden=!approved;
    $("seller-status").hidden=approved;

    if(!approved){

        $("seller-request-form").hidden=Boolean(data.seller);

        $("status-description").textContent=data.seller
            ? "Statut de votre compte : "+data.seller.status
            : "Vous devez demander un compte vendeur.";

        return;

    }

    $("seller-name").textContent=
        data.seller.business_name || "Mon espace";

    await showPage("dashboard");

}

bindForm("login-form",async body=>{

    body.deviceName="Espace vendeur web";

    const result=await api.request("/api/auth/login",{
        method:"POST",body
    });

    if(result.verificationRequired){

        message("Vérifiez votre adresse e-mail.");

        return;

    }

    if(result.mfaRequired){

        challenge=result.challenge;

        $("mfa-form").hidden=false;

        message("Double authentification requise.");

        return;

    }

    api.setToken(result.token);

    await loadIdentity();

    message("Connexion réussie.");

});

bindForm("mfa-form",async body=>{

    body.challenge=challenge;
    body.deviceName="Espace vendeur web";

    const result=await api.request("/api/auth/mfa/login",{
        method:"POST",body
    });

    api.setToken(result.token);

    challenge=null;

    $("mfa-form").hidden=true;

    await loadIdentity();

});

bindForm("seller-request-form",async body=>{

    await api.request("/api/seller",{
        method:"POST",body
    });

    message("Demande vendeur envoyée.");

    await loadIdentity();

});

$("refresh-status").addEventListener("click",()=>{

    loadIdentity().catch(error=>message(error.message));

});

$("logout").addEventListener("click",async()=>{

    try{

        await api.request("/api/auth/logout",{
            method:"POST"
        });

    }catch(error){

        message(error.message);

    }finally{

        resetWorkspace();

    }

});

async function showPage(name){

    if(!approved){
        throw new Error("Compte vendeur non autorisé.");
    }

    for(const page of document.querySelectorAll(".page")){

        page.hidden=page.id!==name;

    }

    if(name==="dashboard") await loadDashboard();
    if(name==="shops") await loadShops();
    if(name==="products") await loadProducts();
    if(name==="orders") { await loadOrders(); await loadSellerShipments(); }
    if(name==="orders") await window.sunuClaims?.load();
    if(name==="finance") await loadFinance();
    if(name==="notifications") await loadNotifications();
if(name==="messaging") await window.sunuMessaging?.open();

}

document.addEventListener("click",event=>{

    const control=event.target.closest("[data-page]");

    if(control){

        showPage(control.dataset.page)
            .catch(error=>message(error.message));

    }

});

async function loadDashboard(){

    const data=await api.request(
        "/api/v2/seller/dashboard"
    );

    const container=$("dashboard-stats");

    container.replaceChildren();

    for(const row of data.sales || []){

        const node=card("Ventes — "+row.currency);

        node.append(

            el("p",money(row.gross,row.currency),"metric"),

            el("p","Articles : "+row.items),

            el("p","Commissions : "+
                money(row.commission,row.currency))

        );

        container.append(node);

    }

    for(const row of data.balances || []){

        const node=card("Solde — "+row.currency);

        node.append(

            el("p",money(row.available,row.currency),"metric"),

            el("p","Revenus nets : "+
                money(row.revenue,row.currency)),

            el("p","Montants réservés : "+
                money(row.reserved,row.currency))

        );

        container.append(node);

    }

}

async function loadShops(){

    const rows=await api.request("/api/seller/shops");

    const container=$("shop-list");

    container.replaceChildren();

    if(!rows.length){

        empty(container,"Vous n'avez pas encore de boutique.");

    }

    for(const shop of rows){

        const node=card(shop.name);
node.append(sellerDeliveryRates(shop));
        node.append(shopPersonalization(shop));

        node.append(

            el("p",shop.description || ""),

            el("p","Statut : "+shop.status),

            el("p","Identifiant : "+shop.id)

        );

        container.append(node);

    }

    return rows;

}

bindForm("shop-form",async body=>{

    await api.request("/api/shops",{
        method:"POST",body
    });

    message("Boutique créée.");

    await loadShops();

});

async function loadProducts(){

    const shops=await api.request("/api/seller/shops");

    const select=$("product-shop");

    select.replaceChildren();

    for(const shop of shops){

        if(shop.status!=="active") continue;

        const option=el("option",shop.name);

        option.value=shop.id;

        select.append(option);

    }

    $("product-form").querySelector("button").disabled=
        select.options.length===0;

    const rows=await api.request("/api/seller/products");

    const container=$("product-list");

    container.replaceChildren();

    if(!rows.length){

        empty(container,"Aucun produit enregistré.");

    }

    for(const product of rows){

        container.append(productCard(product));

    }

}


const creationPhotos = [];

let creationInProgress = false;

const creationPhotoInput =
    document.getElementById("product-create-photos");

const creationPhotoPreview =
    document.getElementById("product-photo-preview");

const creationPhotoStatus =
    document.getElementById("product-photo-status");

const creationPhotoForm =
    document.getElementById("product-form");

function renderCreationPhotos(){

    creationPhotoPreview.replaceChildren();

    creationPhotos.forEach((entry,index)=>{

        const card=document.createElement("div");

        const image=document.createElement("img");

        image.src=entry.url;
        image.alt="Photo "+(index+1);
        image.width=120;
        image.height=120;

        const remove=document.createElement("button");

        remove.type="button";
        remove.textContent="Retirer la photo";
        remove.disabled=creationInProgress;

        remove.addEventListener("click",()=>{

            if(creationInProgress)return;

            URL.revokeObjectURL(entry.url);

            creationPhotos.splice(index,1);

            renderCreationPhotos();

        });

        card.append(image,remove);

        creationPhotoPreview.append(card);

    });

    creationPhotoStatus.textContent =
        creationPhotos.length+" / 5 photos sélectionnées";

}

function clearCreationPhotos(){

    for(const entry of creationPhotos){

        URL.revokeObjectURL(entry.url);

    }

    creationPhotos.length=0;

    creationPhotoInput.value="";

    renderCreationPhotos();

}

creationPhotoInput.addEventListener("change",()=>{

    if(creationInProgress)return;

    const selected=[...creationPhotoInput.files];

    for(const file of selected){

        if(creationPhotos.length>=5){

            message("Maximum 5 photos.");

            break;

        }

        if(!["image/jpeg","image/png","image/webp"]
            .includes(file.type)){

            message("Format de photo non autorisé.");

            continue;

        }

        if(file.size===0 || file.size>5*1024*1024){

            message("Photo vide ou supérieure à 5 Mo.");

            continue;

        }

        creationPhotos.push({
            file,
            url:URL.createObjectURL(file)
        });

    }

    creationPhotoInput.value="";

    renderCreationPhotos();

});

async function uploadCreationPhotos(productId){

    if(!creationPhotos.length)return;

    const data=new FormData();

    for(const entry of creationPhotos){

        data.append("images",entry.file);

    }

    await api.request(
        "/api/v2/products/"+productId+"/images",{
            method:"POST",
            body:data
        }
    );

}


bindForm("product-form",async body=>{

    if(creationInProgress)return;

    creationInProgress=true;

    const submit=creationPhotoForm.querySelector(
        'button:not([type="button"])'
    );

    if(submit)submit.disabled=true;

    creationPhotoInput.disabled=true;

    renderCreationPhotos();

    let result=null;

    try{

        const payload={

            shopId:Number(body.shopId),
            name:body.name,
            description:body.description,
            currency:body.currency,
            price:minorUnits(body.price,body.currency),
            stock:Number(body.stock)

        };

        result=await api.request("/api/products",{
            method:"POST",
            body:payload
        });

        if(!Number.isSafeInteger(Number(result.id)) ||
            Number(result.id)<=0){

            throw new Error("Identifiant produit invalide.");

        }

        const warnings=[];

        try{

            await api.request(
                "/api/v2/products/"+result.id,{
                    method:"PATCH",
                    body:{category:body.category}
                }
            );

        }catch(error){

            warnings.push("Catégorie à compléter.");

        }

        try{

            await uploadCreationPhotos(result.id);

        }catch(error){

            warnings.push(
                "Photos non confirmées. Vérifiez Mes produits " +
                "avant de réessayer depuis la galerie du produit."
            );

        }

        clearCreationPhotos();

        if(warnings.length){

            message(
                "Produit créé. "+warnings.join(" ")
            );

        }else{

            message(
                "Produit créé et soumis à la modération."
            );

        }

        try{

            await loadProducts();

        }catch(error){

            message(
                "Produit créé. Actualisez Mes produits."
            );

        }

    }finally{

        creationInProgress=false;

        creationPhotoInput.disabled=false;

        if(submit)submit.disabled=false;

        renderCreationPhotos();

    }

});

function inputField(label,value,type="text"){

    const wrapper=el("label",label);

    const input=el("input");

    input.type=type;
    input.value=value ?? "";

    wrapper.append(input);

    return {wrapper,input};

}

function productCard(product){

    const node=card(product.name);

    node.append(

        el("p","Statut : "+product.status),

        el("p",money(product.price,product.currency),"metric"),

        el("p","Stock : "+product.stock),

        el("p",product.description || "")

    );

    if(product.status==="archived"){

        return node;

    }

    const editor=el("div");

    editor.hidden=true;

    const name=inputField("Nom",product.name);

    const category=inputField(
        "Catégorie",product.category || ""
    );

    const price=inputField(
        "Prix",
        product.currency==="EUR"
            ? product.price/100
            : product.price,
        "number"
    );

    price.input.step=
        product.currency==="EUR" ? "0.01" : "1";

    const stock=inputField(
        "Stock",product.stock,"number"
    );

    stock.input.min=0;
    stock.input.step=1;

    const description=el("textarea");

    description.value=product.description || "";
    description.maxLength=4000;

    const descriptionLabel=el("label","Description");

    descriptionLabel.append(description);

    editor.append(

        name.wrapper,

        category.wrapper,

        price.wrapper,

        stock.wrapper,

        descriptionLabel,

        button("Enregistrer",async()=>{

            await api.request(
                "/api/v2/products/"+product.id,{

                    method:"PATCH",

                    body:{

                        name:name.input.value,

                        category:category.input.value,

                        description:description.value,

                        price:minorUnits(
                            price.input.value,
                            product.currency
                        ),

                        stock:Number(stock.input.value)

                    }

                }
            );

            message("Produit modifié, modération nécessaire.");

            await loadProducts();

        })

    );

    const files=el("input");

    files.type="file";
    files.multiple=true;
    files.accept="image/jpeg,image/png,image/webp";

    const upload=el("div");

    upload.hidden=true;

    upload.append(

        el("p","Maximum 5 images au total, 5 Mo par image."),

        files,

        button("Envoyer les images",async()=>{

            const selected=[...files.files];

            if(!selected.length || selected.length>5){

                throw new Error("Sélectionnez 1 à 5 images.");

            }

            const data=new FormData();

            for(const file of selected){

                if(file.size>5*1024*1024){

                    throw new Error("Une image dépasse 5 Mo.");

                }

                data.append("images",file);

            }

            await api.request(
                "/api/v2/products/"+product.id+"/images",{

                    method:"POST",

                    body:data

                }
            );

            message("Images envoyées pour modération.");

            await loadProducts();

        })

    );

    const actions=el("div",undefined,"actions");

    actions.append(

        button("Modifier",()=>{

            editor.hidden=!editor.hidden;

        }),

        button("Ajouter des photos",()=>{

            upload.hidden=!upload.hidden;

        }),

        button("Archiver",async()=>{

            if(!confirm("Archiver ce produit ?")) return;

            await api.request(
                "/api/v2/products/"+product.id,
                {method:"DELETE"}
            );

            message("Produit archivé.");

            await loadProducts();

        })

    );

    node.append(actions,editor,upload);
    node.append(productImageManager(product));

    return node;

}

async function loadOrders(){

    const rows=await api.request("/api/seller/orders");

    const container=$("order-list");

    container.replaceChildren();

    if(!rows.length){

        empty(container,"Aucune commande.");

    }

    for(const row of rows){

        const node=card("Commande n° "+row.order_id);

        node.append(

            el("p","Produit n° "+row.product_id),

            el("p","Quantité : "+row.quantity),

            el("p","Montant : "+
                money(row.unit_price*row.quantity,row.currency)),

            el("p","Commission : "+
                money(row.commission,row.currency)),

            el("p","Statut : "+row.fulfillment)

        );

        if(row.tracking_number){

            node.append(
                el("p","Suivi : "+row.tracking_number)
            );

        }

        if(row.fulfillment==="pending"){

            node.append(button("Préparer la commande",async()=>{

                await api.request(
                    "/api/v2/seller/items/"+row.id+"/shipping",{

                        method:"PATCH",

                        body:{status:"preparing"}

                    }
                );

                await loadOrders();

            }));

        }

        if(row.fulfillment==="preparing"){

            const tracking=inputField(
                "Numéro de suivi",""
            );

            node.append(

                tracking.wrapper,

                button("Confirmer l'expédition",async()=>{

                    if(!tracking.input.value.trim()){

                        throw new Error("Numéro de suivi requis.");

                    }

                    await api.request(
                        "/api/v2/seller/items/"+row.id+"/shipping",{

                            method:"PATCH",

                            body:{

                                status:"shipped",

                                trackingNumber:tracking.input.value

                            }

                        }
                    );

                    await loadOrders();

                })

            );

        }

        container.append(node);

    }

}


function sunuFinanceMetric(title,value,currency,color,description){

    const node=el(
        "article",undefined,
        "sunu-finance-card sunu-finance-"+color
    );

    node.append(
        el("h3",title),
        el("strong",money(value,currency)),
        el("p",description)
    );

    return node;
}

async function loadFinance(){

    const current=++sunuFinanceGeneration;

    const balances=$("balance-list");
    const container=$("withdrawal-list");

    balances.replaceChildren(
        el("p","Chargement des soldes...")
    );

    container.replaceChildren();

    const [dashboard,rows]=await Promise.all([
        api.request("/api/v2/seller/dashboard"),
        api.request("/api/v2/seller/withdrawals")
    ]);

    if(current!==sunuFinanceGeneration ||
       !approved || !api.connected()) return;

    balances.replaceChildren();

    for(const currency of ["XOF","EUR"]){

        const row=(dashboard.balances||[])
            .find(item=>item.currency===currency);

        const sales=(dashboard.sales||[])
            .find(item=>item.currency===currency);

        if(!row) continue;

        const group=el(
            "section",undefined,"sunu-finance-group"
        );

        group.append(
            el("h2",currency==="XOF"
                ? "Franc CFA - XOF"
                : "Euro - EUR")
        );

        const grid=el(
            "div",undefined,"sunu-finance-grid"
        );

        const metrics=[
            [
                "Chiffre d'affaires simule",
                sales?.gross??0,
                "neutral",
                "Total brut des ventes enregistrees"
            ],
            [
                "Argent a venir",
                row.upcoming,
                "orange",
                "Commandes en cours, hors fonds litigieux"
            ],
            [
                "Argent disponible",
                row.available,
                "green",
                "Solde net disponible en simulation"
            ],
            [
                "Argent bloque",
                row.blocked,
                "red",
                "Revenus livres bloques par un litige"
            ],
            [
                "Argent a venir bloque",
                row.upcomingBlocked,
                "red",
                "Commandes non livrees sous litige"
            ],
            [
                "Retraits en attente",
                row.pendingWithdrawals,
                "blue",
                "Demandes reservees en attente"
            ],
            [
                "Retraits approuves",
                row.approvedWithdrawals,
                "purple",
                "Approbations simulees, sans transfert"
            ],
            [
                "Commissions SunuShop",
                sales?.commission??0,
                "neutral",
                "Commissions enregistrees"
            ]
        ];

        for(const [title,value,color,description] of metrics){

            if(!Number.isSafeInteger(value))
                throw new Error(
                    "Donnee financiere invalide : "+title
                );

            grid.append(
                sunuFinanceMetric(
                    title,value,currency,color,description
                )
            );
        }

        group.append(grid);

        if(row.discrepancy){

            group.append(el(
                "p",
                "Attention : deficit de "+
                money(row.deficit,currency)+
                ". Les approbations sont protegees.",
                "sunu-finance-warning"
            ));
        }

        balances.append(group);
    }

    if(!balances.children.length){

        balances.append(
            el("p","Aucun solde disponible.")
        );
    }

    const wave=el(
        "section",undefined,"sunu-finance-wave"
    );

    wave.append(
        el("h2","Retraits Wave"),
        el("p",
            "Service de transfert automatique en preparation."),
        el("p",
            "Aucun numero Wave ni transfert reel active.")
    );

    const waveButton=el(
        "button","Configurer Wave - prochainement"
    );

    waveButton.type="button";
    waveButton.disabled=true;

    wave.append(waveButton);
    balances.append(wave);

    const statuses={
        pending:"En attente",
        approved:"Approuve - simulation",
        rejected:"Refuse"
    };

    if(!rows.length){

        empty(container,"Aucun retrait.");

    }

    for(const row of rows){

        const node=card("Retrait #"+row.id);

        node.append(
            el("p",money(row.amount,row.currency),"metric"),
            el("p","Statut : "+
                (statuses[row.status]||row.status)),
            el("p","Devise : "+row.currency),
            el("p","Aucun transfert reel")
        );

        if(Number(row.created_at)>0){

            node.append(el(
                "p",
                "Date : "+new Date(
                    Number(row.created_at)*1000
                ).toLocaleString("fr-FR")
            ));
        }

        container.append(node);
    }
}

bindForm("withdrawal-form",async body=>{

    if(!confirm("Confirmer cette demande de retrait simulé ?")){
        return;
    }

    await api.request("/api/v2/seller/withdrawals",{

        method:"POST",

        body:{

            currency:body.currency,

            amount:minorUnits(body.amount,body.currency)

        }

    });

    message("Demande de retrait simulée enregistrée.");

    await loadFinance();

});

async function loadNotifications(){

    const rows=await api.request("/api/v2/notifications");

    const container=$("notification-list");

    container.replaceChildren();

    if(!rows.length){

        empty(container,"Aucune notification.");

    }

    for(const row of rows){

        const node=card(
            row.is_read ? "Notification" : "Nouvelle notification"
        );

        node.append(el("p",row.message));

        if(!row.is_read){

            node.append(button("Marquer comme lu",async()=>{

                await api.request(
                    "/api/v2/notifications/"+row.id,
                    {method:"PATCH"}
                );

                await loadNotifications();

            }));

        }

        container.append(node);

    }

}

window.addEventListener("seller-session-expired",()=>{

    resetWorkspace();

    message("Session expirée. Reconnectez-vous.");

});
/* SUNUSHOP_CLAIMS_26F */

/* SUNUSHOP_FINANCE_26IF2 */
