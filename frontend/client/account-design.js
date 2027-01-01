"use strict";

/* SUNUSHOP_ACCOUNT_41C */

(function(){

    const icons = {
        home:'<path d="M3 10 12 3l9 7v11h-6v-7H9v7H3z"/>',
        catalog:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
        account:'<circle cx="12" cy="7" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>',
        cart:'<path d="M2 3h3l3 13h11l3-10H6"/><circle cx="9" cy="21" r="1"/><circle cx="19" cy="21" r="1"/>',
        favorites:'<path d="M20 5c-3-3-7-1-8 2-1-3-5-5-8-2-5 5 3 12 8 16 5-4 13-11 8-16z"/>',
        orders:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M9 5V2h6v3M9 15h6"/>',
        delivery:'<path d="M2 4h13v13H2zM15 9h4l3 4v4h-7"/><circle cx="6" cy="19" r="2"/><circle cx="18" cy="19" r="2"/>',
        messaging:'<path d="M3 3h18v14H9l-6 4zM7 8h10M7 12h7"/>',
        contact:'<circle cx="12" cy="7" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2M19 3h4M21 1v4"/>',
        claims:'<rect x="5" y="4" width="14" height="18" rx="2"/><path d="M9 2h6v5H9zM9 12h6M9 16h6"/>',
        notifications:'<path d="M4 17h16l-2-4V9a6 6 0 0 0-12 0v4zM9 21h6"/>',
        shops:'<path d="M3 9 5 3h14l2 6M3 9h18v4H3zM5 13v8h14v-8M10 21v-5h4v5"/>',
        promotions:'<path d="M3 3h9l9 9-9 9-9-9z"/><circle cx="8" cy="8" r="1.5"/>',
        seller:'<rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V3h8v4M3 13h18M10 13v3h4v-3"/>',
        security:'<rect x="4" y="10" width="16" height="12" rx="2"/><path d="M8 10V6a4 4 0 0 1 8 0v4M12 15v3"/>',
        logout:'<path d="M10 3H3v18h7M9 12h13M17 7l5 5-5 5"/>',
        search:'<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>',
        previous:'<path d="m15 5-7 7 7 7"/>',
        next:'<path d="m9 5 7 7-7 7"/>',
        plus:'<path d="M12 4v16M4 12h16"/>',
        minus:'<path d="M4 12h16"/>',
        check:'<path d="m4 12 5 5L20 6"/>',
        close:'<path d="m5 5 14 14M19 5 5 19"/>',
        remove:'<path d="M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7"/>',
        filter:'<path d="M3 4h18l-7 9v7l-4-2v-5z"/>',
        refresh:'<path d="M20 10a8 8 0 1 0-2 8M20 3v7h-7"/>',
        edit:'<path d="m4 16 13-13 4 4L8 20l-5 1z"/>',
        eye:'<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/>'
    };

    function icon(name){
        const svg=document.createElementNS(
            "http://www.w3.org/2000/svg","svg"
        );

        svg.setAttribute("viewBox","0 0 24 24");
        svg.setAttribute("fill","none");
        svg.setAttribute("stroke","currentColor");
        svg.setAttribute("stroke-width","1.7");
        svg.setAttribute("stroke-linecap","round");
        svg.setAttribute("stroke-linejoin","round");
        svg.setAttribute("aria-hidden","true");
        svg.classList.add("sunu-svg-icon");

        svg.innerHTML=icons[name] || icons.check;

        return svg;
    }

    function decorate(control,name){
        if(control.querySelector(".sunu-svg-icon")) return;

        control.prepend(icon(name));
        control.classList.add("sunu-icon-button");
    }

    function connected(){
        return window.MarketplaceAPI.connected();
    }

    function initialize(){

        const shortcuts=document.getElementById(
            "sunu-account-shortcuts"
        );

        const account=document.getElementById("account");

        if(!shortcuts || !account) return;

        const groups=[
            ["Mes achats",[
                ["cart","Mon panier","cart"],
                ["favorites","Mes favoris","favorites"],
                ["orders","Mes commandes","orders"],
                ["delivery","Mes livraisons","orders"]
            ]],
            ["Mes échanges",[
                ["messaging","Mes messages","messaging"],
                ["contact","Contact vendeur","messaging"],
                ["claims","Mes réclamations","orders"],
                ["notifications","Notifications","notifications"]
            ]],
            ["Marketplace",[
                ["shops","Plusieurs boutiques","/client/shop.html"],
                ["promotions","Offres et promotions","account-promotions"],
                ["seller","Espace vendeur","/seller/"],
                ["seller","Devenir vendeur","seller"]
            ]],
            ["Mon profil",[
                ["account","Mon profil","profile"],
                ["security","Paramètres et sécurité","security"]
            ]]
        ];

        shortcuts.replaceChildren();

        for(const [title,entries] of groups){

            const section=document.createElement("section");
            section.className="sunu-account-group";

            const heading=document.createElement("h2");
            heading.textContent=title;

            const grid=document.createElement("div");
            grid.className="sunu-account-icon-grid";

            for(const [symbol,label,destination] of entries){

                const control=document.createElement("button");

                control.type="button";
                control.className="sunu-account-tile";
                control.textContent=label;
                control.dataset.sunuSymbol=symbol;

                decorate(control,symbol);

                if(destination.startsWith("/")){

                    control.addEventListener("click",()=>{
                        if(connected()){
                            location.href=destination;
                        }
                    });

                }else if(destination==="profile"){

                    control.addEventListener("click",()=>{
                        if(connected()){
                            document.getElementById("profile-name")
                                .scrollIntoView({block:"center"});
                        }
                    });

                }else{

                    control.dataset.page=destination;
                }

                grid.append(control);
            }

            section.append(heading,grid);
            shortcuts.append(section);
        }


        /* SUNUSHOP_COUNTERS_41K */

        const counterDefinitions={
            cart:{
                url:"/api/v2/cart",
                count:rows=>rows.reduce(
                    (total,row)=>total+positive(row.quantity),0
                )
            },
            favorites:{
                url:"/api/v2/favorites",
                count:rows=>rows.length
            },
            messaging:{
                url:"/api/v3/messaging/conversations",
                count:rows=>rows.reduce(
                    (total,row)=>total+positive(row.unread),0
                )
            },
            notifications:{
                url:"/api/v2/notifications",
                count:rows=>rows.filter(
                    row=>row.is_read===0 ||
                         row.is_read===false
                ).length
            }
        };

        function positive(value){

            const n=Number(value);

            return Number.isSafeInteger(n) && n>0
                ? n : 0;
        }

        let counterGeneration=0;
        let counterBusy=false;
        let counterLast=0;
        let counterTimer=null;

        function displayCounter(symbol,value){

            const control=shortcuts.querySelector(
                '[data-sunu-symbol="'+symbol+'"]'
            );

            if(!control) return;

            let badge=control.querySelector(
                ".sunu-account-counter"
            );

            if(!badge){

                badge=document.createElement("span");
                badge.className="sunu-account-counter";
                badge.hidden=true;

                control.append(badge);
            }

            const text=value>99 ? "99+" : String(value);

            if(badge.textContent!==text){
                badge.textContent=text;
            }

            badge.hidden=value<=0;

            badge.setAttribute(
                "aria-label",
                String(value)
            );
        }

        function resetCounters(){

            counterGeneration++;
            counterBusy=false;
            counterLast=0;

            clearTimeout(counterTimer);

            for(const symbol of Object.keys(
                counterDefinitions
            )){
                displayCounter(symbol,0);
            }
        }

        async function refreshCounters(force=false){

            if(!connected() ||
               account.hidden ||
               document.hidden ||
               document.getElementById(
                   "connected-account"
               ).hidden){

                return;
            }

            if(counterBusy) return;

            if(!force &&
               Date.now()-counterLast<30000){
                return;
            }

            const generation=counterGeneration;

            counterBusy=true;
            counterLast=Date.now();

            try{

                await Promise.allSettled(
                    Object.entries(counterDefinitions)
                        .map(async([symbol,definition])=>{

                            try{

                                const rows=await window.MarketplaceAPI
                                    .request(definition.url);

                                if(generation!==counterGeneration ||
                                   !connected()) return;

                                if(!Array.isArray(rows)){
                                    displayCounter(symbol,0);
                                    return;
                                }

                                displayCounter(
                                    symbol,
                                    definition.count(rows)
                                );

                            }catch{

                                if(generation===counterGeneration){
                                    displayCounter(symbol,0);
                                }
                            }
                        })
                );

            }finally{

                if(generation===counterGeneration){
                    counterBusy=false;
                }
            }
        }


        /* SUNUSHOP_REFRESH_41L2 */

        function scheduleCounters(){

            clearTimeout(counterTimer);
            counterTimer=null;

            if(!connected()) return;

            counterTimer=setTimeout(async()=>{

                counterTimer=null;

                try{

                    if(connected() &&
                       !account.hidden &&
                       !document.hidden &&
                       !document.getElementById(
                           "connected-account"
                       ).hidden){

                        await refreshCounters(true);
                    }

                }finally{

                    if(connected()){
                        scheduleCounters();
                    }
                }

            },30000);
        }


        window.sunuAccountCounters=Object.freeze({
            refresh:()=>refreshCounters(true),
            reset:resetCounters
        });

        document.addEventListener(
            "visibilitychange",()=>{

                if(!document.hidden && connected()){
                    refreshCounters(true);
                }
            }
        );

        window.addEventListener(
            "session-expired",resetCounters
        );

        /* Boutons de retour vers Mon compte */

        for(const name of [
            "cart","favorites","orders",
            "messaging","notifications",
            "security","seller"
        ]){

            const section=document.getElementById(name);

            if(!section) continue;

            const back=document.createElement("button");

            back.type="button";
            back.className="sunu-account-back";
            back.dataset.page="account";
            back.textContent="Retour vers Mon compte";

            decorate(back,"previous");

            section.prepend(back);
        }

        function identify(control){

            if(control.classList.contains("sunu-photo-prev"))
                return "previous";

            if(control.classList.contains("sunu-photo-next"))
                return "next";

            if(control.id==="logout") return "logout";

            if(control.dataset.page==="account-promotions")
                return "promotions";

            if(icons[control.dataset.page])
                return control.dataset.page;

            const text=control.textContent.trim()
                .toLowerCase().normalize("NFD")
                .replace(/[\u0300-\u036f]/g,"");

            if(text==="+") return "plus";
            if(text==="-") return "minus";
            if(text==="‹") return "previous";
            if(text==="›") return "next";

            if(text.includes("panier")) return "cart";
            if(text.includes("favori")) return "favorites";
            if(text.includes("recherch")) return "search";
            if(text.includes("contact")) return "contact";
            if(text.includes("message")) return "messaging";
            if(text.includes("reclamation")) return "claims";
            if(text.includes("livraison")) return "delivery";
            if(text.includes("promotion")) return "promotions";
            if(text.includes("boutique")) return "shops";
            if(text.includes("commande")) return "orders";
            if(text.includes("supprimer") || text.includes("retirer"))
                return "remove";

            if(text.includes("reinitialiser")) return "refresh";
            if(text.includes("modifier")) return "edit";
            if(text.includes("voir")) return "eye";
            if(text.includes("fermer")) return "close";
            if(text.includes("retour")) return "previous";
            if(text.includes("connecter")) return "account";
            if(text.includes("securite")) return "security";

            return "check";
        }

        function normalizeNavigation(){

    /* SUNUSHOP_NAV_ICONS_41F */

    for(const control of document.querySelectorAll(
        "header nav button[data-page]"
    )){

        const destination=control.dataset.page;

        if(!["home","catalog","account"].includes(destination)){
            continue;
        }

        const drawings=[...control.querySelectorAll("svg")];

        let selected=drawings.find(svg=>
            svg.classList.contains("sunu-svg-icon")
        );

        for(const drawing of drawings){
            if(drawing!==selected){
                drawing.remove();
            }
        }

        if(!selected){
            control.prepend(icon(destination));
        }

        control.classList.add("sunu-icon-button");
    }
}

function update(){

    normalizeNavigation();


            const visible=connected() && !account.hidden &&
                !document.getElementById("connected-account").hidden;

            if(shortcuts.hidden===visible){
                shortcuts.hidden=!visible;

                if(visible){
                    refreshCounters(true);
                    scheduleCounters();
                }
            }

            for(const control of document.querySelectorAll(
                "button"
            )){

                if(!control.querySelector(".sunu-svg-icon") &&
                   control.textContent.trim()){

                    decorate(control,identify(control));
                }
            }

            for(const control of document.querySelectorAll(
                "header nav [data-page]"
            )){

                const allowed=[
                    "home","catalog","account"
                ].includes(control.dataset.page);

                if(!allowed && !control.hidden){
                    control.hidden=true;
                }
            }
        }

        let scheduled=false;

        function schedule(){

            if(scheduled) return;
            scheduled=true;

            requestAnimationFrame(()=>{
                scheduled=false;
                update();
            });
        }

        new MutationObserver(schedule).observe(
            document.body,{
                childList:true,
                subtree:true,
                attributes:true,
                attributeFilter:["hidden"]
            }
        );

        window.addEventListener("session-expired",()=>{
            shortcuts.hidden=true;
            schedule();
        });

        schedule();
    }

    if(document.readyState==="loading"){
        document.addEventListener(
            "DOMContentLoaded",initialize,{once:true}
        );
    }else{
        initialize();
    }

})();

/* SUNUSHOP_FINAL_41M2 */

(function(){

    "use strict";

    function normalizeText(value){

        return String(value || "")
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g,"")
            .replace(/\s+/g," ")
            .trim()
            .toLowerCase();
    }

    function cleanLegacyShortcuts(){

        const controls=document.querySelectorAll(
            "button,a"
        );

        controls.forEach(control=>{

            if(control.closest(
                "main,footer,.page,#sunu-account-shortcuts"
            )) return;

            if(control.closest(
                ".navigation,.shop-header nav"
            )) return;

            const label=normalizeText(
                control.textContent
            );

            if(label!=="reclamations" &&
               label!=="espace vendeur") return;

            if(!control.hidden){
                control.hidden=true;
            }

            control.classList.add(
                "sunu-legacy-shortcut-hidden"
            );

            const parent=control.parentElement;

            if(!parent ||
               parent===document.body ||
               parent.tagName==="HEADER" ||
               parent.tagName==="NAV") return;

            const siblings=[
                ...parent.querySelectorAll("button,a")
            ];

            if(siblings.length>0 &&
               siblings.every(item=>
                   item.classList.contains(
                       "sunu-legacy-shortcut-hidden"
                   )
               ) &&
               normalizeText(parent.textContent)
                   .replace(/reclamations/g,"")
                   .replace(/espace vendeur/g,"")
                   .trim()==="" &&
               !parent.querySelector(
                   "input,select,form,img"
               )){

                parent.classList.add(
                    "sunu-legacy-shortcut-hidden"
                );
            }
        });
    }

    function initialize(){

        let scheduled=false;

        function update(){

            if(scheduled) return;

            scheduled=true;

            requestAnimationFrame(()=>{

                scheduled=false;
                cleanLegacyShortcuts();
            });
        }

        cleanLegacyShortcuts();

        const observer=new MutationObserver(update);

        observer.observe(document.body,{
            childList:true,
            subtree:true,
            attributes:true,
            attributeFilter:["hidden"]
        });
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


/* SUNUSHOP_FINITIONS_41M5 */

(function(){

    "use strict";

    function normalize(value){

        return String(value || "")
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g,"")
            .replace(/\s+/g," ")
            .trim()
            .toLowerCase();
    }

    function update(){

        const nav=document.querySelector(
            ".sunu-bottom-navigation"
        );

        if(nav){

            if(nav.hidden) nav.hidden=false;

            nav.classList.add(
                "sunu-navigation-permanent"
            );

            document.body.classList.add(
                "sunu-fixed-navigation-body"
            );

            const pages=[
                ...document.querySelectorAll(".page")
            ];

            const current=pages.find(page=>
                !page.hidden &&
                page.getClientRects().length>0
            );

            if(current){

                const id=current.id;

                const destination=
                    id==="home" ? "home" :
                    (
                        id==="catalog" ||
                        id==="product" ||
                        id==="product-detail"
                    ) ? "catalog" : "account";

                for(const button of nav.querySelectorAll(
                    "button[data-page]"
                )){

                    const active=
                        button.dataset.page===destination;

                    button.classList.toggle(
                        "sunu-bottom-selected",
                        active
                    );
                }
            }
        }

        /* Supprimer le conteneur vide
           des anciens raccourcis. */

        const hiddenControls=document.querySelectorAll(
            "button.sunu-legacy-shortcut-hidden,"+
            "a.sunu-legacy-shortcut-hidden"
        );

        for(const control of hiddenControls){

            let parent=control.parentElement;

            for(let level=0;level<4 && parent;level++){

                if(parent.matches(
                    "body,html,header,main,footer,nav,.page"
                )) break;

                const remaining=normalize(
                    parent.textContent
                )
                    .replace(/reclamations/g,"")
                    .replace(/espace vendeur/g,"")
                    .trim();

                if(remaining!=="" ||
                   parent.querySelector(
                       "img,input,select,form,nav"
                   )) break;

                const controls=[
                    ...parent.querySelectorAll("button,a")
                ];

                if(controls.length &&
                   controls.every(item=>
                       item.classList.contains(
                           "sunu-legacy-shortcut-hidden"
                       )
                   )){

                    parent.classList.add(
                        "sunu-empty-legacy-bar"
                    );
                }

                parent=parent.parentElement;
            }
        }

        /* Uniformiser le nom du logo. */

        for(const element of document.querySelectorAll(
            "header .brand,header .logo,header .brand-name"
        )){

            const walker=document.createTreeWalker(
                element,
                NodeFilter.SHOW_TEXT
            );

            const nodes=[];

            while(walker.nextNode()){
                nodes.push(walker.currentNode);
            }

            for(const node of nodes){

                const value=node.nodeValue;

                const corrected=value.replace(
                    /Sunu\s+Shop/g,
                    "SunuShop"
                );

                if(corrected!==value){
                    node.nodeValue=corrected;
                }
            }
        }
    }

    function initialize(){

        let pending=false;

        function schedule(){

            if(pending) return;

            pending=true;

            requestAnimationFrame(()=>{

                pending=false;
                update();
            });
        }

        update();

        new MutationObserver(schedule).observe(
            document.body,{
                childList:true,
                subtree:true,
                attributes:true,
                attributeFilter:["hidden"]
            }
        );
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

/* SUNUSHOP_ACCOUNT_COMPACT_44A */

(function(){

    "use strict";

    function initialize(){

        const account=document.getElementById("account");
        const guest=document.getElementById("guest-account");
        const profile=document.getElementById("profile-name");

        if(!account || !guest || !profile) return;

        const header=document.querySelector("header");

        if(!header) return;

        const name=document.createElement("div");

        name.className="sunu-account-name-44";
        name.hidden=true;

        header.appendChild(name);

        function normalize(value){

            return String(value || "")
                .normalize("NFD")
                .replace(/[\u0300-\u036f]/g,"")
                .replace(/\s+/g," ")
                .trim()
                .toLowerCase();

        }

        function visible(element){

            for(let node=element;node;node=node.parentElement){

                if(node.hidden ||
                   getComputedStyle(node).display==="none"){

                    return false;

                }

            }

            return true;

        }

        function update(){

            const active=Boolean(
                window.MarketplaceAPI &&
                window.MarketplaceAPI.connected() &&
                visible(account) &&
                !visible(guest)
            );

            document.body.classList.toggle(
                "sunu-account-compact-44",
                active
            );

            const value=active
                ? profile.textContent.trim()
                : "";

            if(name.textContent!==value){

                name.textContent=value;

            }

            name.hidden=!active || !value;

            if(!active) return;

            const texts=new Set([
                "espace client sunushop",
                "mon espace sunushop",
                "espace client sunushopmon espace sunushop",
                "retrouvez vos informations personnelles, vos achats et les services de votre compte."
            ]);

            for(const element of account.querySelectorAll(
                "h1,h2,h3,p,span,small,strong,div"
            )){

                if(texts.has(normalize(element.textContent))){

                    element.classList.add(
                        "sunu-account-intro-hidden-44"
                    );

                }

            }

            for(const element of document.querySelectorAll(
                "[role='status'],[role='alert'],.notice,.message,.alert,p"
            )){

                element.classList.toggle(
                    "sunu-login-success-hidden-44",
                    /^connexion reussie[.!]?$/.test(
                        normalize(element.textContent)
                    )
                );

            }

        }

        let pending=false;

        function schedule(){

            if(pending) return;

            pending=true;

            requestAnimationFrame(()=>{

                pending=false;
                update();

            });

        }

        const observer=new MutationObserver(schedule);

        observer.observe(document.body,{

            childList:true,
            subtree:true,
            characterData:true,
            attributes:true,
            attributeFilter:["hidden"]

        });

        window.addEventListener(
            "marketplace:session-expired",
            schedule
        );

        document.addEventListener("click",schedule);

        update();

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

/* SUNUSHOP_PROFILE_COMPACT_44C1 */

(function(){

    "use strict";

    function initialize(){

        const account=document.getElementById("account");
        const profile=document.getElementById("profile-name");

        const shortcuts=document.getElementById(
            "sunu-account-shortcuts"
        );

        if(!account || !profile || !shortcuts) return;

        const panel=profile.closest(".panel");

        if(!panel || panel.contains(shortcuts)) return;

        function normalize(value){

            return String(value || "")
                .normalize("NFD")
                .replace(/[\u0300-\u036f]/g,"")
                .replace(/\s+/g," ")
                .trim()
                .toLowerCase();

        }

        const logout=[...panel.querySelectorAll("button")]
            .find(button=>
                normalize(button.textContent)==="deconnexion"
            );

        if(!logout) return;

        panel.classList.add("sunu-profile-panel-44c1");

        const actions=document.createElement("div");

        actions.className="sunu-profile-actions-44c1";
        actions.hidden=true;

        const close=document.createElement("button");

        close.type="button";
        close.className="sunu-profile-close-44c1";
        close.textContent="Fermer le profil";
        close.hidden=true;

        const compactLogout=document.createElement("button");

        compactLogout.type="button";
        compactLogout.className="sunu-compact-logout-44c1";

        const svg=document.createElementNS(
            "http://www.w3.org/2000/svg","svg"
        );

        svg.setAttribute("viewBox","0 0 24 24");
        svg.setAttribute("fill","none");
        svg.setAttribute("stroke","currentColor");
        svg.setAttribute("stroke-width","1.7");
        svg.setAttribute("stroke-linecap","round");
        svg.setAttribute("stroke-linejoin","round");
        svg.setAttribute("aria-hidden","true");

        svg.classList.add("sunu-svg-icon");

        svg.innerHTML='<path d="M10 3H3v18h7M9 12h13M17 7l5 5-5 5"/>';

        compactLogout.appendChild(svg);

        compactLogout.appendChild(
            document.createTextNode("D\u00e9connexion")
        );

        compactLogout.addEventListener("click",()=>{

            if(!logout.disabled){

                logout.click();

            }

        });

        actions.append(close,compactLogout);

        shortcuts.insertAdjacentElement("afterend",actions);

        let expanded=false;
        let wasActive=false;

        function active(){

            return document.body.classList.contains(
                "sunu-account-compact-44"
            );

        }

        function render(){

            const enabled=active();

            if(!enabled || !wasActive){

                expanded=false;

            }

            wasActive=enabled;

            actions.hidden=!enabled;
            close.hidden=!expanded;

            compactLogout.disabled=logout.disabled;

            panel.classList.toggle(
                "sunu-profile-expanded-44c1",
                enabled && expanded
            );

            for(const tile of shortcuts.querySelectorAll(
                ".sunu-account-tile"
            )){

                if(normalize(tile.textContent)==="mon profil"){

                    tile.setAttribute(
                        "aria-expanded",
                        String(enabled && expanded)
                    );

                }

            }

            for(const title of account.querySelectorAll("h1,h2")){

                if(normalize(title.textContent)==="mon compte"){

                    title.classList.add(
                        "sunu-profile-title-hidden-44c1"
                    );

                }

            }

        }

        close.addEventListener("click",()=>{

            expanded=false;

            render();

            const tile=[...shortcuts.querySelectorAll(
                ".sunu-account-tile"
            )].find(element=>
                normalize(element.textContent)==="mon profil"
            );

            if(tile) tile.focus();

        });

        shortcuts.addEventListener("click",event=>{

            const tile=event.target.closest(
                ".sunu-account-tile"
            );

            if(!tile || !active()) return;

            if(normalize(tile.textContent)!=="mon profil") return;

            event.preventDefault();
            event.stopImmediatePropagation();

            expanded=!expanded;

            render();

            if(expanded){

                panel.scrollIntoView({
                    block:"nearest",
                    behavior:"auto"
                });

            }

        },true);

        const observer=new MutationObserver(render);

        observer.observe(document.body,{

            attributes:true,
            attributeFilter:["class"]

        });

        const logoutObserver=new MutationObserver(render);

        logoutObserver.observe(logout,{

            attributes:true,
            attributeFilter:["disabled"]

        });

        render();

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
