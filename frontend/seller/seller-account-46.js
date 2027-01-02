(function () {
    "use strict";

    const icons = {
        user:'<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>',
        orders:'<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M9 5V3h6v2M8 11h8M8 15h8"/>',
        message:'<path d="M21 11a9 9 0 0 1-9 9H4l2-5a9 9 0 1 1 15-4Z"/>',
        bell:'<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/>',
        wallet:'<rect x="3" y="5" width="18" height="15" rx="3"/><path d="M21 10h-6v5h6M16 12.5h1"/>',
        shop:'<path d="M3 9l2-6h14l2 6M3 9v3a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0V9M5 15v6h14v-6"/>',
        logout:'<path d="M10 4H4v16h6M14 8l4 4-4 4M9 12h9"/>',
        settings:'<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/>',
        arrow:'<path d="m9 6 6 6-6 6"/>'
    };

    function icon(name) {

        const span = document.createElement("span");

        span.className = "sunu-account-icon-46";

        span.setAttribute("aria-hidden","true");

        span.innerHTML =
            '<svg viewBox="0 0 24 24" fill="none" ' +
            'stroke="currentColor" stroke-width="1.8" ' +
            'stroke-linecap="round" stroke-linejoin="round">' +
            (icons[name] || icons.settings) +
            '</svg>';

        return span;
    }

    function section(title,key) {

        const container = document.createElement("section");

        container.className = "sunu-account-section-46";
        container.dataset.accountGroup = key;

        const heading = document.createElement("h2");

        heading.textContent = title;

        container.append(heading);

        return container;
    }

    function decorateControl(control,kind) {

        if(control.dataset.accountModern46) return;

        control.dataset.accountModern46 = "true";

        control.classList.add("sunu-account-row-46");

        control.prepend(icon(kind));

        const arrow = icon("arrow");

        arrow.classList.add("sunu-account-arrow-46");

        control.append(arrow);
    }

    function initialize() {

        const account = document.getElementById("account");

        if(!account || account.dataset.accountDesign46) {
            return;
        }

        const controls = Array.from(
            account.querySelectorAll("button,a")
        );

        if(!controls.length) return;

        account.dataset.accountDesign46 = "true";

        account.classList.add("sunu-account-modern-46");

        const header = document.createElement("header");

        header.className = "sunu-account-header-46";

        const avatar = icon("user");

        avatar.classList.add("sunu-account-avatar-46");

        const identity = document.createElement("div");

        const name = document.createElement("h1");

        name.className = "sunu-account-name-46";

        const role = document.createElement("p");

        role.textContent = "Espace vendeur SunuShop";

        identity.append(name,role);

        header.append(avatar,identity);

        function synchronizeIdentity() {

            const original = document.getElementById(
                "seller-name"
            );

            name.textContent =
                original?.textContent?.trim() ||
                "Mon compte";
        }

        synchronizeIdentity();

        const sellerName = document.getElementById(
            "seller-name"
        );

        if(sellerName) {

            new MutationObserver(
                synchronizeIdentity
            ).observe(sellerName,{
                childList:true,
                subtree:true,
                characterData:true
            });
        }

        const groups = {
            commerce:section(
                "Gestion commerciale","commerce"
            ),
            communication:section(
                "Communication","communication"
            ),
            finance:section(
                "Finances","finance"
            ),
            settings:section(
                "Informations et navigation","settings"
            ),
            session:section(
                "Session","session"
            )
        };

        const layout = document.createElement("div");

        layout.className = "sunu-account-layout-46";

        for(const control of controls) {

            const label = control.textContent.trim();

            const page = control.dataset.page || "";

            let group = "settings";
            let kind = "settings";

            if(
                page === "orders" ||
                /commande|exp.dition|r.clamation/i.test(label)
            ) {

                group = "commerce";
                kind = "orders";

            } else if(
                page === "messaging" ||
                /messagerie/i.test(label)
            ) {

                group = "communication";
                kind = "message";

            } else if(
                page === "notifications" ||
                /notification/i.test(label)
            ) {

                group = "communication";
                kind = "bell";

            } else if(
                page === "finance" ||
                /finance|solde|transaction|stripe/i.test(label)
            ) {

                group = "finance";
                kind = "wallet";

            } else if(
                /d.connexion|d.connecter/i.test(label)
            ) {

                group = "session";
                kind = "logout";

            } else if(
                /client|marketplace/i.test(label)
            ) {

                kind = "shop";
            }

            decorateControl(control,kind);

            groups[group].append(control);
        }

        const notice = document.createElement("p");

        notice.className = "sunu-account-finance-notice-46";

        notice.textContent =
            "Paiements et retraits d'argent en pause.";

        groups.finance.append(notice);

        for(const group of Object.values(groups)) {

            if(group.querySelector("button,a")) {
                layout.append(group);
            }
        }

        account.prepend(header);

        account.append(layout);

        for(const child of Array.from(account.children)) {

            if(child === header || child === layout) {
                continue;
            }

            if(!child.querySelector("button,a")) {

                child.classList.add(
                    "sunu-account-legacy-46"
                );
            }
        }
    }

    initialize();

    const workspace = document.getElementById("workspace");

    if(workspace) {

        const observer = new MutationObserver(
            initialize
        );

        observer.observe(workspace,{
            childList:true,
            subtree:true
        });
    }

})();

/* SUNUSHOP_ACCOUNT_COMMERCIAL_GROUP5B */

(function () {
    "use strict";

    const moved = new Map();

    function normalize(value) {
        return String(value || "")
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g,"")
            .trim()
            .toLowerCase();
    }

    function icon(kind) {

        const paths = {
            claims:'<path d="M12 3 3 7v5c0 5 4 8 9 10 5-2 9-5 9-10V7Z"/><path d="M12 8v5M12 17h.01"/>',
            finance:'<rect x="3" y="5" width="18" height="15" rx="3"/><path d="M21 10h-6v5h6"/>',
            arrow:'<path d="m9 6 6 6-6 6"/>'
        };

        const span = document.createElement("span");

        span.className = "sunu-account-icon-46";

        span.setAttribute("aria-hidden","true");

        span.innerHTML =
            '<svg viewBox="0 0 24 24" fill="none" ' +
            'stroke="currentColor" stroke-width="1.8" ' +
            'stroke-linecap="round" stroke-linejoin="round">' +
            paths[kind] +
            '</svg>';

        return span;
    }

    function restore() {

        for(const [navigation,record] of moved) {

            for(const proxy of record.proxies) {
                proxy.remove();
            }

            navigation.classList.remove(
                "sunu-commercial-relocated-46"
            );
        }

        moved.clear();
    }

    function makeProxy(control,kind,paused) {

        const button = document.createElement("button");

        button.type = "button";

        button.className =
            "sunu-account-row-46 sunu-account-commercial-46";

        button.dataset.commercialService46 = kind;

        button.append(
            icon(kind === "claims" ? "claims" : "finance")
        );

        const label = document.createElement("span");

        label.textContent = control.textContent.trim();

        button.append(label);

        if(paused) {

            const badge = document.createElement("span");

            badge.className = "sunu-account-paused-46";

            badge.textContent = "En pause";

            button.append(badge);

            button.disabled = true;

        } else {

            const arrow = icon("arrow");

            arrow.classList.add(
                "sunu-account-arrow-46"
            );

            button.append(arrow);

            button.addEventListener("click",()=>{

                if(!control.isConnected) return;

                if(control.disabled) return;

                control.click();
            });
        }

        return button;
    }

    function synchronize() {

        const workspace =
            document.getElementById("workspace");

        const account =
            document.getElementById("account");

        if(!workspace || workspace.hidden || !account) {

            restore();

            return;
        }

        const commerce = account.querySelector(
            '[data-account-group="commerce"]'
        );

        const finance = account.querySelector(
            '[data-account-group="finance"]'
        );

        const settings = account.querySelector(
            '[data-account-group="settings"]'
        );

        if(!commerce || !finance || !settings) return;

        for(const [navigation,record] of moved) {

            if(!navigation.isConnected) {

                for(const proxy of record.proxies) {
                    proxy.remove();
                }

                moved.delete(navigation);
            }
        }

        const navigations = document.querySelectorAll(
            ".mp-commercial-navigation"
        );

        for(const navigation of navigations) {

            if(moved.has(navigation)) continue;

            const controls = Array.from(
                navigation.querySelectorAll("button,a")
            );

            if(!controls.length) continue;

            const classified = controls.map(control=>{

                const label = normalize(
                    control.textContent
                );

                if(/reclamation|litige/.test(label)) {

                    return {
                        control,
                        kind:"claims",
                        destination:commerce,
                        paused:false
                    };
                }

                if(/stripe/.test(label)) {

                    return {
                        control,
                        kind:"stripe",
                        destination:finance,
                        paused:true
                    };
                }

                if(/transaction/.test(label)) {

                    return {
                        control,
                        kind:"transactions",
                        destination:finance,
                        paused:true
                    };
                }

                if(
                    control.tagName === "A" &&
                    control.getAttribute("href") === "/client/" &&
                    settings.querySelector('a[href="/client/"]')
                ) {

                    return {
                        control,
                        kind:"client",
                        duplicate:true
                    };
                }

                return null;
            });

            // Ne pas masquer un menu contenant
            // une fonctionnalite non identifiee.

            if(classified.some(item=>!item)) continue;

            const proxies = [];

            for(const item of classified) {

                if(item.duplicate) continue;

                const proxy = makeProxy(
                    item.control,
                    item.kind,
                    item.paused
                );

                const notice = item.destination.querySelector(
                    ".sunu-account-finance-notice-46"
                );

                if(notice) {

                    notice.before(proxy);

                } else {

                    item.destination.append(proxy);
                }

                proxies.push(proxy);
            }

            moved.set(navigation,{proxies});

            navigation.classList.add(
                "sunu-commercial-relocated-46"
            );
        }
    }

    let scheduled = false;

    function schedule() {

        if(scheduled) return;

        scheduled = true;

        queueMicrotask(()=>{

            scheduled = false;

            synchronize();
        });
    }

    new MutationObserver(schedule).observe(
        document.body,
        {
            childList:true,
            subtree:true,
            attributes:true,
            attributeFilter:["hidden"]
        }
    );

    schedule();

})();

/* SUNUSHOP_CLAIMS_GROUP5C */

(function(){

    "use strict";

    const panel = document.querySelector(
        "#orders #sunu-claims-panel"
    );

    if(!panel) return;

    if(panel.dataset.claimsModern46) return;

    panel.dataset.claimsModern46 = "1";

    panel.classList.add(
        "sunu-claims-modern-46"
    );

    const icons = {

        shield: '<path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11z"/><path d="M9 12l2 2 4-4"/>',

        message: '<path d="M21 11.5a8.4 8.4 0 0 1-9 8.5 9 9 0 0 1-4-.9L3 21l1.9-5A9 9 0 1 1 21 11.5z"/>',

        image: '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/>',

        history: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',

        refresh: '<path d="M20 7v5h-5M4 17v-5h5"/><path d="M6 7a8 8 0 0 1 13 1M18 17a8 8 0 0 1-13-1"/>',

        arrow: '<path d="m9 18 6-6-6-6"/>',

        back: '<path d="m15 18-6-6 6-6"/>',

        send: '<path d="m22 2-7 20-4-9-9-4 20-7zM22 2 11 13"/>',

        download: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>'

    };

    function icon(name){

        const span = document.createElement("span");

        span.className = "sunu-claim-icon-46";

        span.setAttribute("aria-hidden","true");

        span.innerHTML =
            '<svg viewBox="0 0 24 24" fill="none" ' +
            'stroke="currentColor" stroke-width="1.8" ' +
            'stroke-linecap="round" stroke-linejoin="round">' +
            icons[name] +
            '</svg>';

        return span;
    }

    function decorate(node,name){

        if(node.dataset.claimIcon46) return;

        node.dataset.claimIcon46 = "1";

        node.prepend(icon(name));
    }

    function refresh(){

        const title = panel.querySelector(":scope > h2");

        if(title){

            decorate(title,"shield");
        }

        for(const card of panel.querySelectorAll(
            ".sunu-claim-card"
        )){

            const heading = card.querySelector("h3");

            if(!heading) continue;

            const text = heading.textContent.trim();

            let name = "shield";

            if(/Discussion/i.test(text)) name = "message";

            if(/Preuves/i.test(text)) name = "image";

            if(/Historique/i.test(text)) name = "history";

            decorate(heading,name);

            if(/^Dossier #/.test(text)){

                card.classList.add(
                    "sunu-claim-list-card-46"
                );

                const paragraphs = card.querySelectorAll(
                    ":scope > p"
                );

                if(paragraphs[1]){

                    paragraphs[1].classList.add(
                        "sunu-claim-status-46"
                    );
                }
            }

            if(/^Reclamation #/.test(text)){

                const status = card.querySelector(":scope > p");

                if(status){

                    status.classList.add(
                        "sunu-claim-status-46"
                    );
                }
            }
        }

        for(const button of panel.querySelectorAll("button")){

            const text = button.textContent.trim();

            let name = "arrow";

            if(/Actualiser/i.test(text)) name = "refresh";

            if(/Retour/i.test(text)) name = "back";

            if(/Envoyer/i.test(text)) name = "send";

            if(/Ajouter une preuve/i.test(text)) name = "image";

            if(/Telecharger/i.test(text)) name = "download";

            decorate(button,name);
        }

        for(const select of panel.querySelectorAll(
            ":scope > select"
        )){

            select.setAttribute(
                "aria-label",
                "Filtrer les reclamations par statut"
            );
        }

        for(const input of panel.querySelectorAll(
            'input[type="file"]'
        )){

            input.setAttribute(
                "aria-label",
                "Choisir une preuve photographique"
            );
        }

        for(const textarea of panel.querySelectorAll("textarea")){

            textarea.setAttribute(
                "aria-label",
                textarea.placeholder || "Message"
            );
        }
    }

    new MutationObserver(refresh).observe(panel,{

        childList:true,

        subtree:true

    });

    refresh();

})();


/* SUNUSHOP_CLAIMS_DIALOG_GROUP5C3B */

(function(){

    "use strict";

    const paths = {

        shield:'<path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11z"/><path d="m9 12 2 2 4-4"/>',

        close:'<path d="m6 6 12 12M18 6 6 18"/>',

        arrow:'<path d="m9 18 6-6-6-6"/>',

        message:'<path d="M21 11a9 9 0 0 1-9 9 10 10 0 0 1-4-.8L3 21l2-5a9 9 0 1 1 16-5z"/>',

        refresh:'<path d="M20 7v5h-5M4 17v-5h5"/><path d="M6 7a8 8 0 0 1 13 1M18 17a8 8 0 0 1-13-1"/>',

        image:'<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8" cy="8" r="2"/><path d="m3 18 6-6 4 4 4-4 4 4"/>',

        send:'<path d="m22 2-7 20-4-9-9-4 20-7zM22 2 11 13"/>'

    };

    function normalize(value){

        return String(value || "")
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g,"")
            .toLowerCase()
            .trim();
    }

    function decorate(element,name){

        if(element.dataset.claimDialogIcon46) return;

        if(element.querySelector("svg")) return;

        element.dataset.claimDialogIcon46="1";

        const icon=document.createElement("span");

        icon.className="sunu-claim-icon-46";

        icon.setAttribute("aria-hidden","true");

        icon.innerHTML=
            '<svg viewBox="0 0 24 24" fill="none" '+
            'stroke="currentColor" stroke-width="1.8" '+
            'stroke-linecap="round" stroke-linejoin="round">'+
            paths[name]+'</svg>';

        element.prepend(icon);
    }

    let scheduled=false;

    function synchronize(){

        scheduled=false;

        for(const dialog of document.querySelectorAll(
            "dialog.mp-commercial-dialog"
        )){

            if(!dialog.open){

                dialog.classList.remove(
                    "sunu-claims-dialog-46"
                );

                continue;
            }

            const headings=Array.from(
                dialog.querySelectorAll("h1,h2,h3")
            );

            const isClaims=headings.some(
                h=>/reclamation|litige/.test(
                    normalize(h.textContent)
                )
            );

            if(!isClaims){

                dialog.classList.remove(
                    "sunu-claims-dialog-46"
                );

                continue;
            }

            dialog.classList.add(
                "sunu-claims-dialog-46"
            );

            for(const heading of headings){

                decorate(heading,"shield");
            }

            for(const button of dialog.querySelectorAll("button")){

                const text=normalize(
                    button.textContent+" "+
                    (button.getAttribute("aria-label")||"")
                );

                let name="arrow";

                if(/fermer|close/.test(text)) name="close";

                else if(/actualiser/.test(text)) name="refresh";

                else if(/envoyer|repondre/.test(text)) name="send";

                else if(/preuve|photo/.test(text)) name="image";

                else if(/discussion|message/.test(text)) name="message";

                decorate(button,name);
            }

        }
    }

    function schedule(){

        if(scheduled) return;

        scheduled=true;

        queueMicrotask(synchronize);
    }

    function initialize(){

        new MutationObserver(schedule).observe(
            document.body,
            {
                childList:true,
                subtree:true,
                attributes:true,
                attributeFilter:["open"]
            }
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


/* SUNUSHOP_SECURITY_GROUP5D */
(()=>{
    "use strict";

    const api=window.SellerAPI;
    let generation=0;

    function el(tag,text){
        const node=document.createElement(tag);
        if(text!==undefined) node.textContent=String(text);
        return node;
    }

    function icon(type){
        const ns="http://www.w3.org/2000/svg";
        const svg=document.createElementNS(ns,"svg");

        svg.setAttribute("viewBox","0 0 24 24");
        svg.setAttribute("fill","none");
        svg.setAttribute("stroke","currentColor");
        svg.setAttribute("stroke-width","1.7");
        svg.setAttribute("stroke-linecap","round");
        svg.setAttribute("stroke-linejoin","round");
        svg.setAttribute("aria-hidden","true");

        const paths={
            user:"M4 21v-2a8 8 0 0 1 16 0v2 M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8",
            shield:"M12 3 21 7v5c0 5-9 10-9 10S3 17 3 12V7z M8 12l3 3 5-6",
            device:"M3 4h18v13H3z M8 21h8 M12 17v4",
            history:"M3 12a9 9 0 1 0 3-7 M3 3v6h6 M12 7v5l4 2",
            legal:"M6 3h9l4 4v14H6z M14 3v5h5 M9 12h7 M9 16h7"
        };

        const path=document.createElementNS(ns,"path");
        path.setAttribute("d",paths[type]||paths.shield);
        svg.append(path);
        return svg;
    }

    function init(){

        const account=document.getElementById("account");

        if(!account || document.getElementById("sunu-security-5d")) return;

        const root=el("section");
        root.id="sunu-security-5d";

        const dialog=el("dialog");
        dialog.id="sunu-security-dialog-5d";
        dialog.setAttribute("aria-label","Profil et sécurité");

        const title=el("h2");
        const status=el("p");

        status.setAttribute("role","status");
        status.setAttribute("aria-live","polite");

        const content=el("div");

        function clear(){

            generation++;
            content.replaceChildren();
            status.textContent="";
        }

        /* SUNUSHOP_FORCED_CLOSE_5DI2C */

function close(force=false){

    if(sensitivePending && force!==true) return;

            clear();

            if(dialog.open) dialog.close();
        }

        function button(text,action){

            const node=el("button",text);
            node.type="button";

            node.addEventListener("click",async()=>{

                const current=generation;
                node.disabled=true;

                try{
                    await action();
                }catch(error){
                    if(current===generation){
                        status.textContent=error.message;
                    }
                }finally{
                    node.disabled=false;
                }
            });

            return node;
        }

        function form(fields,label,action){

            const node=el("form");

            for(const field of fields){

                const wrapper=el("label",field.label);
                const input=el("input");

                input.name=field.name;
                input.type=field.type||"password";
                input.required=true;
                input.autocomplete=field.autocomplete||"off";

                if(field.min) input.minLength=field.min;

                if(field.pattern){
                    input.pattern=field.pattern;
                    input.inputMode="numeric";
                }

                wrapper.append(input);
                node.append(wrapper);
            }

            const submit=el("button",label);
            submit.type="submit";
            node.append(submit);

            node.addEventListener("submit",async event=>{

                event.preventDefault();

                const current=generation;
                submit.disabled=true;
                status.textContent="";

                const body=Object.fromEntries(new FormData(node));

                try{
                    await action(body,current);
                }catch(error){
                    if(current===generation){
                        status.textContent=error.message;
                    }
                }finally{
                    node.reset();
                    submit.disabled=false;
                }
            });

            return node;
        }


/* SUNUSHOP_SENSITIVE_LOCK_5DI2 */

let sensitivePending=false;

/* SUNUSHOP_SENSITIVE_SESSION_G7C */
async function sensitiveRequest(path,options){
    const operationSessionVersion=api.sessionVersion();

    if(sensitivePending){
        throw new Error("Une operation de securite est deja en cours.");
    }

    sensitivePending=true;

    dialog.setAttribute("aria-busy","true");

    const controls=Array.from(
        dialog.querySelectorAll("button,input")
    );

    const previous=controls.map(
        node=>({node,disabled:node.disabled})
    );

    for(const node of controls){
        node.disabled=true;
    }

    try{

        const result=await api.request(path,options);

        if(operationSessionVersion!==api.sessionVersion()){
            throw new Error("Cette operation appartient a une ancienne session.");
        }

        return result;

    }finally{

        sensitivePending=false;

        dialog.removeAttribute("aria-busy");

        for(const item of previous){
            item.node.disabled=item.disabled;
        }
    }
}

function active(current){

            return current===generation &&
                dialog.open &&
                api.connected();
        }

        function disconnect(){

            close();
            api.clear();

            window.dispatchEvent(
                new Event("seller-session-expired")
            );
        }

        async function profile(current){

            const data=await api.request("/api/auth/me");

            if(!active(current)) return;

            content.append(
                el("p","Prénom : "+(data.firstName||"")),
                el("p","Nom : "+(data.lastName||"")),
                el("p","E-mail : "+(data.email||"")),
                el("p",data.emailVerified
                    ? "Adresse e-mail vérifiée"
                    : "Adresse e-mail non vérifiée")
            );
        }

        async function security(current){

            const mfa=await api.request("/api/auth/mfa/status");

            if(!active(current)) return;

            content.append(
                el("h3","Modifier mon mot de passe"),
                el("p","Minimum 12 caractères. Une reconnexion sera nécessaire.")
            );

            content.append(form([
                {
                    name:"currentPassword",
                    label:"Mot de passe actuel",
                    autocomplete:"current-password"
                },
                {
                    name:"password",
                    label:"Nouveau mot de passe",
                    autocomplete:"new-password",
                    min:12
                },
                {
                    name:"confirmPassword",
                    label:"Confirmer le mot de passe",
                    autocomplete:"new-password",
                    min:12
                }
            ],"Modifier le mot de passe",async(body,current)=>{

                if(body.password!==body.confirmPassword){
                    throw new Error("Les mots de passe sont différents.");
                }

                if(new TextEncoder().encode(body.password).length>72){
                    throw new Error("Mot de passe trop long.");
                }

                /* SUNUSHOP_FORCED_SUCCESS_G7E2 */
                const passwordSessionVersion=api.sessionVersion();

                await sensitiveRequest("/api/auth/password/change",{
                    method:"POST",body
                });

                if(passwordSessionVersion===api.sessionVersion() &&
                   api.connected()){
                    disconnect();
                }
            }));

            content.append(
                el("h3","Double authentification"),
                el("p",mfa.enabled
                    ? "Double authentification activée"
                    : "Double authentification désactivée"),
                el("p","Codes de récupération restants : "+
                    Number(mfa.recoveryCodesRemaining||0))
            );

            if(mfa.enabled) return;

            const enrollment=el("div");

            content.append(form([
                {
                    name:"password",
                    label:"Confirmer votre mot de passe",
                    autocomplete:"current-password"
                }
            ],"Configurer la double authentification",async(body,current)=>{

                const result=await api.request("/api/auth/mfa/setup",{
                    method:"POST",body
                });

                if(!active(current)) return;

                if(!/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(result.qr)){
                    throw new Error("QR Code invalide.");
                }

                const qr=el("img");
                qr.src=result.qr;
                qr.alt="QR Code de configuration";

                enrollment.replaceChildren(
                    el("p","Scannez ce QR Code avec votre application d'authentification."),
                    qr
                );

                enrollment.append(form([
                    {
                        name:"code",
                        label:"Code à six chiffres",
                        type:"text",
                        autocomplete:"one-time-code",
                        pattern:"[0-9]{6}"
                    }
                ],"Activer la double authentification",async(body,current)=>{

                    const mfaSessionVersion=api.sessionVersion();

                    const result=await sensitiveRequest("/api/auth/mfa/confirm",{
                        method:"POST",body
                    });

                    /* SUNUSHOP_MFA_RECOVERY_G8A13 */

                    if(mfaSessionVersion!==api.sessionVersion() ||
                       !api.connected()){
                        return;
                    }

                    const codes=Array.isArray(result.recoveryCodes)
                        ? result.recoveryCodes.slice()
                        : [];

                    disconnect();

                    title.textContent="Codes de récupération";

                    content.append(
                        el("p","Conservez ces codes dans un endroit sûr. Vous devrez vous reconnecter.")
                    );

                    for(const code of codes){
                        content.append(el("p",code));
                    }

                    content.append(
                        button("Codes conservés",close)
                    );

                    dialog.showModal();
                }));
            }),enrollment);
        }

        async function sessions(current){

            const rows=await api.request("/api/auth/sessions");

            if(!active(current)) return;

            if(!rows.length){
                content.append(el("p","Aucun appareil connecté."));
            }

            for(const row of rows){

                const id=Number(row.id);

                if(!Number.isSafeInteger(id)||id<1) continue;

                const card=el("article");

                card.append(
                    el("strong",row.device_name||"Appareil inconnu"),
                    el("p",row.current===1
                        ? "Appareil actuel"
                        : "Session active"),
                    button("Déconnecter",async()=>{

                        if(!confirm("Déconnecter cet appareil ?")) return;

                        const deviceSessionVersion=api.sessionVersion();

                        await sensitiveRequest("/api/auth/sessions/"+id,{
                            method:"DELETE"
                        });

                        if(row.current===1 &&
                           deviceSessionVersion===api.sessionVersion() &&
                           api.connected()){
                            disconnect();
                        }else if(active(current)){
                            await open("sessions","Appareils connectés");
                        }
                    })
                );

                content.append(card);
            }

            content.append(button("Déconnecter tous les appareils",async()=>{

                if(!confirm("Déconnecter tous les appareils ?")) return;

                const allSessionsVersion=api.sessionVersion();

                await sensitiveRequest("/api/auth/sessions",{
                    method:"DELETE"
                });

                if(allSessionsVersion===api.sessionVersion() &&
                   api.connected()){
                    disconnect();
                }
            }));
        }

        async function history(current){

            const rows=await api.request("/api/auth/history");

            if(!active(current)) return;

            const labels={
                success:"Connexion réussie",
                password_changed:"Mot de passe modifié",
                session_revoked:"Session révoquée"
            };

            if(!rows.length){
                content.append(el("p","Aucune activité enregistrée."));
            }

            for(const row of rows){

                const card=el("article");

                card.append(
                    el("strong",labels[row.event]||row.event),
                    el("p",row.device_name||""),
                    el("p",new Date(
                        Number(row.created_at)*1000
                    ).toLocaleString("fr-FR"))
                );

                content.append(card);
            }
        }

        async function legal(){

            content.append(
                el("h3","Documents juridiques SunuShop"),
                el("p","Consultez les documents existants et leur statut de validation.")
            );

            const link=el("a","Consulter les informations juridiques");
            link.href="/legal/";
            content.append(link);
        }

        const loaders={profile,security,sessions,history,legal};

        async function open(type,label){

            clear();

            if(!api.connected()) return;

            const current=generation;

            title.textContent=label;

            if(!dialog.open) dialog.showModal();

            status.textContent="Chargement...";

            try{

                await loaders[type](current);

                if(current===generation){
                    status.textContent="";
                }

            }catch(error){

                if(current===generation){
                    status.textContent=error.message;
                }
            }
        }

        dialog.append(
            title,
            button("Fermer",close),
            status,
            content
        );

        dialog.addEventListener("cancel",event=>{
    if(sensitivePending){
        event.preventDefault();
        return;
    }
    clear();
});

        dialog.addEventListener("close",()=>{
            if(!dialog.open) clear();
        });

        document.addEventListener("submit",event=>{
            if(!dialog.contains(event.target) && dialog.open){
                close();
            }
        },true);

        window.addEventListener("seller-session-expired",()=>{

    close(true);

});

        document.addEventListener("click",event=>{

            if(event.target.closest("#logout,.sunu-seller-logout-46")){
                close();
            }
        });

        root.append(el("h3","Profil et sécurité"));

        const items=[
            ["profile","Mon profil","user"],
            ["security","Paramètres et sécurité","shield"],
            ["sessions","Appareils connectés","device"],
            ["history","Activité du compte","history"],
            ["legal","Informations juridiques","legal"]
        ];

        for(const [type,label,symbol] of items){

            const control=button("",()=>open(type,label));

            control.dataset.security5d=type;

            control.append(
                icon(symbol),
                el("span",label)
            );

            root.append(control);
        }

        account.append(root);
        document.body.append(dialog);
    }

    if(document.readyState==="loading"){
        document.addEventListener("DOMContentLoaded",init);
    }else{
        init();
    }

})();


/* SUNUSHOP_LEGAL_GROUP5DI3D */
(()=>{
    "use strict";

    function initializeLegalFooter(){

        if(!document.getElementById("account")) return;

        function synchronize(){

            const nav=document.getElementById(
                "sunu-seller-navigation-46"
            );

            const connected=Boolean(
                window.SellerAPI &&
                window.SellerAPI.connected() &&
                nav &&
                nav.getClientRects().length &&
                getComputedStyle(nav).visibility!=="hidden"
            );

            const footers=document.querySelectorAll(
                "footer.sunu-final-footer, footer.mp-legal-footer, .sunu-final-footer"
            );

            for(const footer of footers){

                const links=footer.querySelectorAll(
                    'a[href="/legal/"]'
                );

                for(const link of links){

                    link.classList.toggle(
                        "sunu-seller-legal-hidden-5di3d",
                        connected
                    );

                }
            }
        }

        let scheduled=false;

        function schedule(){

            if(scheduled) return;

            scheduled=true;

            requestAnimationFrame(()=>{
                scheduled=false;
                synchronize();
            });
        }

        const observer=new MutationObserver(schedule);

        observer.observe(document.body,{
            subtree:true,
            childList:true,
            attributes:true,
            attributeFilter:["hidden","class","style"]
        });

        window.addEventListener(
            "seller-session-expired",
            schedule
        );

        synchronize();
    }

    if(document.readyState==="loading"){

        document.addEventListener(
            "DOMContentLoaded",
            initializeLegalFooter,
            {once:true}
        );

    }else{
        initializeLegalFooter();
    }

})();
