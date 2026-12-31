"use strict";

const api=window.AdminAPI;
const $=id=>document.getElementById(id);

let challenge=null;
let users=[];
let sellers=[];
let products=[];
let generation=0;

const labels={

    users:"Utilisateurs",
    sellers:"Vendeurs",
    shops:"Boutiques",
    products:"Produits",
    orders:"Commandes",
    withdrawals:"Retraits",
    reviews:"Avis clients"

};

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

function card(title){

    const node=el("article",undefined,"card");

    node.append(el("h3",title));

    return node;

}

function button(text,action,className){

    const node=el("button",text,className);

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

        const submit=form.querySelector("button");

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

function date(value){

    return new Date(
        Number(value)*1000
    ).toLocaleString("fr-FR");

}

function clearWorkspace(){
    window.sunuAdminStatistics?.clear();

    window.djibyCommercial?.close();


    generation++;

    api.clear();

    challenge=null;

    users=[];
    sellers=[];
    products=[];

    $("authentication").hidden=false;
    $("workspace").hidden=true;
    $("logout").hidden=true;
    $("mfa-form").hidden=true;

    $("admin-identity").textContent="";

    for(const id of [

        "dashboard-list","user-list","seller-list",
        "product-list","withdrawal-list",
        "commission-current","admin-list","audit-list",
        "finance-summary-list","finance-balance-list",
        "finance-transaction-list"

    ]){

        $(id).replaceChildren();

    }

    for(const form of document.querySelectorAll("form")){
        form.reset();
    }

    $("user-search").value="";

}

async function openWorkspace(){

    const current=++generation;

    // Le serveur doit confirmer les droits administratifs.
    const dashboard=await api.request(
        "/api/v2/admin/dashboard"
    );

    const profile=await api.request("/api/auth/me");

    if(current!==generation) return;

    $("admin-identity").textContent=
        profile.firstName+" "+profile.lastName;

    $("authentication").hidden=true;
    $("workspace").hidden=false;
    $("logout").hidden=false;

    await showPage("dashboard",dashboard);

}

bindForm("login-form",async body=>{

    challenge=null;
    $("mfa-form").hidden=true;

    body.deviceName="Administration SunuShop";

    const result=await api.request("/api/auth/login",{
        method:"POST",body
    });

    if(result.verificationRequired){

        message("Adresse e-mail non vérifiée.");

        return;

    }

    if(!result.mfaRequired){

        if(result.token){

            api.setToken(result.token);

            try{

                await api.request("/api/auth/logout",{
                    method:"POST"
                });

            }finally{

                api.clear();

            }

        }

        throw new Error(
            "Double authentification administrative obligatoire."
        );

    }

    challenge=result.challenge;

    $("mfa-form").hidden=false;

    message("Saisissez votre code Authenticator.");

});

bindForm("mfa-form",async body=>{

    if(!challenge){

        throw new Error("Recommencez la connexion.");

    }

    const result=await api.request("/api/auth/mfa/login",{

        method:"POST",

        body:{

            challenge,

            code:body.code,

            method:"totp",

            deviceName:"Administration SunuShop"

        }

    });

    challenge=null;

    api.setToken(result.token);

    try{

        await openWorkspace();

        message("Connexion administrative réussie.");

    }catch(error){

        try{

            await api.request("/api/auth/logout",{
                method:"POST"
            });

        }catch{}

        clearWorkspace();

        throw error;

    }

});

$("logout").addEventListener("click",async()=>{

    try{

        await api.request("/api/auth/logout",{
            method:"POST"
        });

    }catch(error){

        message(error.message);

    }finally{

        clearWorkspace();

    }

});

async function showPage(name,initial){
    window.sunuAdminStatistics?.clear();


    const current=generation;

    for(const page of document.querySelectorAll(".page")){

        page.hidden=page.id!==name;

    }

    try{

        if(name==="dashboard"){
            await loadDashboard(initial);
            if(current===generation &&
               !$("workspace").hidden &&
               !$("dashboard").hidden){
                window.sunuAdminStatistics?.mount();
            }
        }
        if(name==="users") await loadUsers();
        if(name==="sellers") await loadSellers();
        if(name==="products") await loadProducts();
        if(name==="withdrawals") await loadWithdrawals();
        if(name==="commission") await loadCommission();
        if(name==="admins") await loadAdmins();
        if(name==="audit") await loadAudit();
        if(name==="finance") { await loadFinance(); await loadAdminShipments(); }
    if(name==="finance") await window.sunuClaims?.load();

    }catch(error){

        if(current!==generation) return;

        if(error.status===403){

            const section=$(name);

            message("Votre rôle ne permet pas cet accès.");

            for(const container of section.querySelectorAll(
                '[id$="-list"],#commission-current'
            )){

                container.replaceChildren();

            }

            return;

        }

        throw error;

    }

}

document.addEventListener("click",event=>{

    const control=event.target.closest("[data-page]");

    if(control){

        showPage(control.dataset.page)
            .catch(error=>message(error.message));

    }

});

async function loadDashboard(initial){

    const current=generation;

    const data=initial || await api.request(
        "/api/v2/admin/dashboard"
    );

    if(current!==generation) return;

    const container=$("dashboard-list");

    container.replaceChildren();

    for(const [key,value] of Object.entries(data.stats || {})){

        const node=card(labels[key] || key);

        node.append(el("p",value,"metric"));

        container.append(node);

    }

}

async function loadUsers(){

    const current=generation;

    const rows=await api.request("/api/v2/admin/users");

    if(current!==generation) return;

    users=rows;

    renderUsers();

}

function renderUsers(){

    const query=$("user-search").value.trim().toLowerCase();

    const container=$("user-list");

    container.replaceChildren();

    for(const user of users){

        const name=user.first_name+" "+user.last_name;

        if(query && !(name+" "+user.email+" "+user.id)
            .toLowerCase().includes(query)){

            continue;

        }

        const node=card(name);

        node.append(

            el("p","Identifiant : "+user.id),

            el("p",user.email),

            el("p","Statut : "+user.status),

            el("p","Inscription : "+date(user.created_at))

        );

        const next=user.status==="active"
            ? "suspended"
            : "active";

        node.append(button(

            next==="suspended"
                ? "Suspendre"
                : "Réactiver",

            async()=>{

                if(!confirm("Confirmer cette modification ?")){
                    return;
                }

                const result=await api.request(
                    "/api/v2/admin/users/"+user.id,{

                        method:"PATCH",

                        body:{status:next}

                    }
                );

                if(result.updated!==1){

                    throw new Error("Aucun compte modifié.");

                }

                message("Compte utilisateur mis à jour.");

                await loadUsers();

            },

            next==="suspended" ? "danger" : undefined

        ));

        container.append(node);

    }

}

$("user-search").addEventListener("input",renderUsers);

async function loadSellers(){

    const current=generation;

    const rows=await api.request("/api/admin/sellers");

    if(current!==generation) return;

    sellers=rows;

    renderSellers();

}

function renderSellers(){

    const filter=$("seller-filter").value;

    const container=$("seller-list");

    container.replaceChildren();

    for(const seller of sellers){

        if(filter && seller.status!==filter) continue;

        const node=card(seller.business_name);

        node.append(

            el("p","Vendeur n° "+seller.id),

            el("p","Utilisateur n° "+seller.user_id),

            el("p","Pays : "+seller.country),

            el("p","Statut : "+seller.status)

        );

        const actions=el("div",undefined,"actions");

        for(const [status,label] of [

            ["approved","Approuver"],

            ["rejected","Refuser"],

            ["suspended","Suspendre"]

        ]){

            if(status===seller.status) continue;

            actions.append(button(label,async()=>{

                if(!confirm("Confirmer : "+label+" ?")) return;

                const result=await api.request(
                    "/api/admin/sellers/"+seller.id,{

                        method:"PATCH",

                        body:{status}

                    }
                );

                if(result.updated!==1){

                    throw new Error("Aucun vendeur modifié.");

                }

                message("Statut vendeur mis à jour.");

                await loadSellers();

            },status==="approved" ? undefined : "danger"));

        }

        node.append(actions);

        container.append(node);

    }

}

$("seller-filter").addEventListener("change",renderSellers);

async function loadProducts(){

    const current=generation;

    const rows=await api.request("/api/admin/products");

    if(current!==generation) return;

    products=rows;

    renderProducts();

}

function renderProducts(){

    const filter=$("product-filter").value;

    const container=$("product-list");

    container.replaceChildren();

    for(const product of products){

        if(filter && product.status!==filter) continue;

        const node=card(product.name);
        node.append(adminProductPreview(product.id));

        node.append(

            el("p","Produit n° "+product.id),

            el("p","Boutique n° "+product.shop_id),

            el("p",product.description || ""),

            el("p",money(product.price,product.currency)),

            el("p","Stock : "+product.stock),

            el("p","Statut : "+product.status)

        );

        const actions=el("div",undefined,"actions");

        for(const [status,label] of [

            ["approved","Approuver"],

            ["rejected","Refuser"],

            ["archived","Archiver"]

        ]){

            if(status===product.status) continue;

            actions.append(button(label,async()=>{

                if(!confirm("Confirmer : "+label+" ?")) return;

                const result=await api.request(
                    "/api/admin/products/"+product.id,{

                        method:"PATCH",

                        body:{status}

                    }
                );

                if(result.updated!==1){

                    throw new Error("Aucun produit modifié.");

                }

                message("Statut produit mis à jour.");

                await loadProducts();

            },status==="approved" ? undefined : "danger"));

        }

        node.append(actions);

        container.append(node);

    }

}

$("product-filter").addEventListener("change",renderProducts);

async function loadWithdrawals(){

    const current=generation;

    const rows=await api.request(
        "/api/v2/admin/withdrawals"
    );

    if(current!==generation) return;

    const container=$("withdrawal-list");

    container.replaceChildren();

    for(const row of rows){

        const node=card("Retrait n° "+row.id);

        node.append(

            el("p","Vendeur n° "+row.seller_id),

            el("p",money(row.amount,row.currency),"metric"),

            el("p","Statut : "+row.status),

            el("p","Simulation uniquement")

        );

        if(row.status==="pending"){

            const actions=el("div",undefined,"actions");

            for(const [status,label] of [

                ["approved","Approuver"],

                ["rejected","Refuser"]

            ]){

                actions.append(button(label,async()=>{

                    if(!confirm(
                        label+" ce retrait simulé ?"
                    )) return;

                    await api.request(
                        "/api/v2/admin/withdrawals/"+row.id,{

                            method:"PATCH",

                            body:{status}

                        }
                    );

                    message("Retrait simulé traité.");

                    await loadWithdrawals();

                },status==="rejected" ? "danger" : undefined));

            }

            node.append(actions);

        }

        container.append(node);

    }

}

async function loadCommission(){

    const current=generation;

    const data=await api.request(
        "/api/v2/admin/commission"
    );

    if(current!==generation) return;

    $("commission-current").replaceChildren(

        el("h2","Commission actuelle"),

        el("p",(data.basisPoints/100).toFixed(2)+" %","metric")

    );

}

bindForm("commission-form",async body=>{

    const text=String(body.percentage).trim();

    if(!/^\d+(\.\d{1,2})?$/.test(text)){

        throw new Error("Pourcentage invalide.");

    }

    const [whole,fraction=""]=text.split(".");

    const basisPoints=
        Number(whole)*100+
        Number(fraction.padEnd(2,"0"));

    if(!Number.isSafeInteger(basisPoints) ||
       basisPoints<0 || basisPoints>3000){

        throw new Error("Commission autorisée : 0 à 30 %.");

    }

    if(!confirm("Modifier la commission de la marketplace ?")){
        return;
    }

    await api.request("/api/v2/admin/commission",{

        method:"PATCH",

        body:{basisPoints}

    });

    message("Commission modifiée.");

    await loadCommission();

});

async function loadAdmins(){

    const current=generation;

    const rows=await api.request(
        "/api/admin-auth/accounts"
    );

    if(current!==generation) return;

    const container=$("admin-list");

    container.replaceChildren();

    for(const account of rows){

        const node=card(account.email);

        node.append(

            el("p","Utilisateur n° "+account.user_id),

            el("p","Rôle : "+account.role),

            el("p","Statut : "+account.status)

        );

        if(account.role!=="super_admin" &&
           account.status==="active"){

            node.append(button("Désactiver",async()=>{

                if(!confirm("Désactiver cet administrateur ?")){
                    return;
                }

                await api.request(
                    "/api/admin-auth/accounts/"+account.user_id,
                    {method:"DELETE"}
                );

                message("Administrateur désactivé.");

                await loadAdmins();

            },"danger"));

        }

        container.append(node);

    }

}

bindForm("admin-form",async body=>{

    const userId=Number(body.userId);

    if(!Number.isSafeInteger(userId) || userId<1){

        throw new Error("Identifiant utilisateur invalide.");

    }

    if(!confirm("Attribuer ce rôle administratif ?")) return;

    await api.request("/api/admin-auth/accounts/"+userId,{

        method:"POST",

        body:{role:body.role}

    });

    message("Rôle administratif attribué.");

    await loadAdmins();

});

async function loadAudit(){

    const current=generation;

    const rows=await api.request("/api/v2/admin/audit");

    if(current!==generation) return;

    const container=$("audit-list");

    container.replaceChildren();

    for(const row of rows){

        const node=card(row.action);

        node.append(

            el("p","Utilisateur : "+(row.user_id ?? "Système")),

            el("p","Cible : "+(row.target_type || "")),

            el("p","Identifiant : "+(row.target_id ?? "")),

            el("p",date(row.created_at))

        );

        container.append(node);

    }

}

window.addEventListener("admin-session-expired",()=>{

    clearWorkspace();

    message("Session administrative expirée.");

});
/* SUNUSHOP_CLAIMS_26F */
