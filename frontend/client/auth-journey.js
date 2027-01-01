"use strict";

(function(){

    const guest=document.getElementById("guest-account");
    const account=document.getElementById("account");

    if(!guest || !account) return;

    const forms={};

    for(const id of [
        "login","register","verify","resend",
        "forgot","reset","mfa-login"
    ]){
        forms[id]=document.getElementById(id+"-form");

        if(!forms[id]){
            throw new Error("Formulaire manquant : "+id);
        }
    }

    const grid=guest.querySelector(".form-grid");
    const help=guest.querySelector(".sunu-account-help");

    const panel=document.createElement("section");
    panel.className="sunu-auth-panel";

    const progress=document.createElement("p");
    progress.className="sunu-auth-progress";

    const heading=document.createElement("h2");
    heading.tabIndex=-1;

    const description=document.createElement("p");
    description.className="sunu-auth-description";

    const errorBox=document.createElement("p");
    errorBox.className="sunu-auth-error";
    errorBox.setAttribute("role","alert");
    errorBox.hidden=true;

    const workspace=document.createElement("div");
    const actions=document.createElement("div");
    actions.className="sunu-auth-actions";

    panel.append(
        progress,heading,description,
        errorBox,workspace,actions
    );

    guest.prepend(panel);

    for(const form of Object.values(forms)){

        workspace.append(form);

        form.hidden=true;

        const title=form.querySelector("h2");

        if(title) title.hidden=true;

        for(const input of form.querySelectorAll(
            'input[type="password"]'
        )){

            const wrapper=document.createElement("div");
            wrapper.className="sunu-auth-password";

            input.before(wrapper);
            wrapper.append(input);

            const toggle=document.createElement("button");
            toggle.type="button";
            toggle.className="sunu-auth-eye";
            toggle.setAttribute("aria-label","Afficher le mot de passe");
            toggle.setAttribute("aria-pressed","false");

            toggle.innerHTML=
                '<svg viewBox="0 0 24 24" fill="none" '+
                'stroke="currentColor" stroke-width="1.7" '+
                'aria-hidden="true"><path d="M2 12s4-7 10-7 '+
                '10 7 10 7-4 7-10 7-10-7-10-7z"/>'+
                '<circle cx="12" cy="12" r="3"/></svg>';

            toggle.addEventListener("click",()=>{

                const visible=input.type==="password";

                input.type=visible?"text":"password";

                toggle.setAttribute(
                    "aria-label",
                    visible?"Masquer le mot de passe":
                    "Afficher le mot de passe"
                );

                toggle.setAttribute(
                    "aria-pressed",String(visible)
                );
            });

            wrapper.append(toggle);
        }
    }

    if(grid) grid.remove();

    let current="welcome";
    let busy=false;
    let loginChallenge=null;
    let pendingEmail="";

    const screens={

        welcome:[
            null,[],
            "Bienvenue sur SunuShop",
            "Connectez-vous ou créez votre compte.",
            ""
        ],

        loginEmail:[
            "login",["email"],
            "Votre adresse e-mail",
            "Saisissez votre adresse e-mail pour continuer.",
            "Connexion - Étape 1 sur 2"
        ],

        loginPassword:[
            "login",["password"],
            "Votre mot de passe",
            "Saisissez le mot de passe de votre compte.",
            "Connexion - Étape 2 sur 2"
        ],

        registerName:[
            "register",["firstName","lastName"],
            "Comment vous appelez-vous ?",
            "Renseignez votre prénom et votre nom.",
            "Inscription - Étape 1 sur 4"
        ],

        registerEmail:[
            "register",["email"],
            "Votre adresse e-mail",
            "Cette adresse permettra de sécuriser votre compte.",
            "Inscription - Étape 2 sur 4"
        ],

        registerPassword:[
            "register",["password","confirmPassword"],
            "Créez votre mot de passe",
            "Choisissez un mot de passe d'au moins 12 caractères.",
            "Inscription - Étape 3 sur 4"
        ],

        verify:[
            "verify",["token"],
            "Vérifiez votre adresse e-mail",
            "Saisissez le jeton reçu par e-mail.",
            "Vérification de votre compte"
        ],

        resend:[
            "resend",["email"],
            "Renvoyer la vérification",
            "Indiquez votre adresse e-mail.",
            ""
        ],

        verified:[
            null,[],
            "Adresse e-mail vérifiée",
            "Vous pouvez maintenant vous connecter.",
            "Inscription terminée"
        ],

        forgot:[
            "forgot",["email"],
            "Mot de passe oublié ?",
            "Indiquez l'adresse e-mail de votre compte.",
            "Récupération - Étape 1"
        ],

        forgotSent:[
            null,[],
            "Consultez votre messagerie",
            "Si un compte correspond à cette adresse, "+
            "les instructions de récupération vous seront envoyées.",
            "Récupération - Étape 2"
        ],

        resetToken:[
            "reset",["token"],
            "Code de récupération",
            "Saisissez le jeton temporaire reçu par e-mail.",
            "Récupération - Étape 3"
        ],

        resetPassword:[
            "reset",["password","confirmPassword"],
            "Nouveau mot de passe",
            "Choisissez et confirmez votre nouveau mot de passe.",
            "Récupération - Étape 4"
        ],

        resetDone:[
            null,[],
            "Mot de passe modifié",
            "Vous pouvez vous connecter avec votre nouveau mot de passe.",
            "Récupération terminée"
        ],

        mfa:[
            "mfa-login",["method","code"],
            "Double authentification",
            "Saisissez votre code de sécurité.",
            "Vérification de sécurité"
        ]
    };

    function iconButton(label,action,primary=false){

        const button=document.createElement("button");

        button.type="button";

        button.className=primary
            ?"sunu-auth-primary"
            :"sunu-auth-secondary";

        button.innerHTML=
            '<svg viewBox="0 0 24 24" fill="none" '+
            'stroke="currentColor" stroke-width="1.8" '+
            'aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6"/>'+
            '</svg>';

        button.append(document.createTextNode(label));

        button.addEventListener("click",()=>{
            if(!busy) action();
        });

        actions.append(button);
    }

    function clearError(){
        errorBox.hidden=true;
        errorBox.textContent="";
    }

    function showError(text){
        errorBox.textContent=String(text);
        errorBox.hidden=false;
    }

    function clearSecrets(){

        for(const form of Object.values(forms)){

            for(const input of form.querySelectorAll(
                'input[name="password"],'+
                'input[name="confirmPassword"],'+
                'input[name="token"],input[name="code"]'
            )){
                input.value="";

                if(
                    input.name==="password" ||
                    input.name==="confirmPassword"
                ){
                    input.type="password";

                    const toggle=input.parentElement.querySelector(
                        ".sunu-auth-eye"
                    );

                    if(toggle){
                        toggle.setAttribute("aria-pressed","false");
                        toggle.setAttribute(
                            "aria-label","Afficher le mot de passe"
                        );
                    }
                }
            }
        }

        loginChallenge=null;
    }

    function restart(){

        clearSecrets();

        for(const form of Object.values(forms)){
            form.reset();
        }

        pendingEmail="";
        render("welcome");
    }

    function render(name){

        const screen=screens[name];

        if(!screen) return;

        /* SUNUSHOP_AUTH_SECURITY_41N10 */

        const previous=current;

        if(previous!==name){

            for(const [key,form] of Object.entries(forms)){

                for(const input of form.querySelectorAll(
                    'input[name="password"],'+
                    'input[name="confirmPassword"],'+
                    'input[name="token"],input[name="code"]'
                )){

                    // Le code de recuperation doit rester
                    // disponible entre ces deux etapes.
                    const preserveResetToken=
                        key==="reset" &&
                        input.name==="token" &&
                        previous==="resetToken" &&
                        name==="resetPassword";

                    if(!preserveResetToken){
                        input.value="";
                    }

                    if(
                        input.name==="password" ||
                        input.name==="confirmPassword"
                    ){

                        input.type="password";

                        const toggle=input.parentElement
                            .querySelector(".sunu-auth-eye");

                        if(toggle){

                            toggle.setAttribute(
                                "aria-pressed","false"
                            );

                            toggle.setAttribute(
                                "aria-label",
                                "Afficher le mot de passe"
                            );
                        }
                    }
                }
            }

            if(name!=="mfa"){
                loginChallenge=null;
            }
        }

        current=name;

        clearError();

        const [formName,fields,title,text,step]=screen;

        panel.dataset.authScreen=name;

        heading.textContent=title;
        description.textContent=text;
        progress.textContent=step;
        progress.hidden=!step;

        actions.replaceChildren();

        if(help) help.hidden=name!=="welcome";

        for(const [key,form] of Object.entries(forms)){

            form.hidden=key!==formName;

            for(const label of form.querySelectorAll("label")){

                const input=label.querySelector("input,select");

                if(!input) continue;

                label.hidden=!fields.includes(input.name);

                // Les champs restent disponibles pour FormData.
                // Leur validation est effectuée étape par étape.
            }

            form.noValidate=true;
        }

        if(formName){

            const form=forms[formName];

            const submit=form.querySelector(
                'button:not([type="button"])'
            );

            const finalLabels={
                loginPassword:"Se connecter",
                registerPassword:"Créer mon compte",
                verify:"Vérifier mon adresse e-mail",
                resend:"Renvoyer le message",
                forgot:"Envoyer les instructions",
                resetPassword:"Modifier mon mot de passe",
                mfa:"Confirmer la connexion"
            };

            submit.textContent=finalLabels[name] || "Continuer";
        }

        const back={
            loginEmail:"welcome",
            loginPassword:"loginEmail",
            registerName:"welcome",
            registerEmail:"registerName",
            registerPassword:"registerEmail",
            verify:"welcome",
            resend:"verify",
            forgot:"loginEmail",
            forgotSent:"forgot",
            resetToken:"forgotSent",
            resetPassword:"resetToken",
            mfa:"loginEmail"
        };

        if(name==="welcome"){

            iconButton("Se connecter",()=>render("loginEmail"),true);

            iconButton("Créer un compte",()=>render("registerName"));

            iconButton("Vérifier mon e-mail",()=>render("verify"));

            iconButton("Mot de passe oublié",()=>render("forgot"));

            iconButton(
                "J'ai un jeton de récupération",
                ()=>render("resetToken")
            );
        }

        if(name==="loginPassword"){

            iconButton("Mot de passe oublié ?",()=>{

                forms.forgot.elements.email.value=
                    forms.login.elements.email.value;

                clearSecrets();
                render("forgot");
            });
        }

        if(name==="verify"){

            iconButton("Renvoyer le message",()=>{

                forms.resend.elements.email.value=pendingEmail;

                render("resend");
            });
        }

        if(name==="forgotSent"){

            iconButton(
                "J'ai reçu mon jeton",
                ()=>render("resetToken"),
                true
            );
        }

        if(name==="verified" || name==="resetDone"){

            iconButton("Se connecter",()=>{

                forms.login.elements.email.value=pendingEmail;

                render("loginEmail");

            },true);
        }

        if(back[name]){

            iconButton("Retour",()=>{

                if(name==="mfa" || back[name]==="welcome"){
                    clearSecrets();
                }

                render(back[name]);
            });
        }

        heading.focus({preventScroll:true});
    }

    function validate(form,fields){

        for(const name of fields){

            const input=form.elements.namedItem(name);

            if(!input) return false;

            if(!input.checkValidity()){

                input.reportValidity();
                return false;
            }
        }

        return true;
    }

    async function request(path,body){

        return window.MarketplaceAPI.request(
            "/api/auth/"+path,
            {method:"POST",body}
        );
    }

    async function finishLogin(result){

        window.MarketplaceAPI.acceptLogin(result);

        clearSecrets();

        await loadAccount();

        restart();

        message("Connexion r\u00e9ussie.");
    }

    for(const [key,form] of Object.entries(forms)){

        form.addEventListener("submit",async event=>{

            event.preventDefault();

            if(busy) return;

            const screen=screens[current];

            if(screen[0]!==key) return;

            if(!validate(form,screen[1])) return;

            clearError();

            const body=Object.fromEntries(new FormData(form));

            const submit=form.querySelector(
                'button:not([type="button"])'
            );

            const original=submit.textContent;

            busy=true;
            submit.disabled=true;
            panel.setAttribute("aria-busy","true");

            try{

                switch(current){

                    case "loginEmail":
                        render("loginPassword");
                        break;

                    case "registerName":
                        render("registerEmail");
                        break;

                    case "registerEmail":
                        render("registerPassword");
                        break;

                    case "resetToken":
                        render("resetPassword");
                        break;

                    case "loginPassword":{

                        submit.textContent="Connexion en cours...";

                        pendingEmail=body.email;

                        const result=await request("login",{
                            ...body,
                            deviceName:"Navigateur web"
                        });

                        form.elements.password.value="";

                        if(result.verificationRequired){

                            render("verify");

                        }else if(result.mfaRequired){

                            loginChallenge=result.challenge;

                            render("mfa");

                        }else{

                            await finishLogin(result);
                        }

                        break;
                    }

                    case "registerPassword":{

                        if(body.password!==body.confirmPassword){
                            throw new Error(
                                "Les mots de passe ne correspondent pas."
                            );
                        }

                        submit.textContent="Création en cours...";

                        await request("register",body);

                        pendingEmail=body.email;

                        form.reset();

                        render("verify");

                        break;
                    }

                    case "verify":

                        await request("email/verify",body);

                        form.reset();

                        render("verified");

                        break;

                    case "resend":

                        await request("email/resend",body);

                        pendingEmail=body.email;

                        render("verify");

                        description.textContent=
                            "Si nécessaire, un nouveau message "+
                            "de vérification sera envoyé.";

                        break;

                    case "forgot":

                        await request("password/forgot",body);

                        pendingEmail=body.email;

                        render("forgotSent");

                        break;

                    case "resetPassword":

                        if(body.password!==body.confirmPassword){
                            throw new Error(
                                "Les mots de passe ne correspondent pas."
                            );
                        }

                        await request("password/reset",body);

                        form.reset();

                        render("resetDone");

                        break;

                    case "mfa":{

                        if(!loginChallenge){
                            render("loginEmail");
                            throw new Error("Reconnectez-vous.");
                        }

                        const result=await request("mfa/login",{
                            ...body,
                            challenge:loginChallenge,
                            deviceName:"Navigateur web"
                        });

                        await finishLogin(result);

                        break;
                    }
                }

            }catch(error){

                showError(error.message);

            }finally{

                busy=false;
                submit.disabled=false;

                if(current===Object.keys(screens).find(
                    name=>screens[name]===screen
                )){
                    submit.textContent=original;
                }

                panel.removeAttribute("aria-busy");

                if(account.hidden || guest.hidden){
                    restart();
                }
            }
        });
    }

    new MutationObserver(()=>{

        if(account.hidden || guest.hidden){

            if(!busy) restart();
        }

    }).observe(account,{
        attributes:true,
        attributeFilter:["hidden"]
    });

    new MutationObserver(()=>{

        if(guest.hidden && !busy) restart();

        if(!guest.hidden && !window.MarketplaceAPI.connected()){
            if(!busy && current==="mfa" && !loginChallenge){
                restart();
            }
        }

    }).observe(guest,{
        attributes:true,
        attributeFilter:["hidden"]
    });

    window.addEventListener("session-expired",restart);

    window.addEventListener("pagehide",clearSecrets);


    /* SUNUSHOP_AUTH_DESIGN_41N6 */

    const progressTrack=document.createElement("div");
    progressTrack.className="sunu-auth-progress-track";
    progressTrack.setAttribute("role","progressbar");
    progressTrack.setAttribute("aria-label","Progression");

    const progressFill=document.createElement("span");
    progressTrack.append(progressFill);
    progress.after(progressTrack);

    const steps={
        loginEmail:[1,2],
        loginPassword:[2,2],
        registerName:[1,4],
        registerEmail:[2,4],
        registerPassword:[3,4],
        verify:[4,4],
        verified:[4,4],
        forgot:[1,4],
        forgotSent:[2,4],
        resetToken:[3,4],
        resetPassword:[4,4],
        resetDone:[4,4]
    };

    const footer=document.querySelector(
        ".sunu-commercial-footer"
    );

    const minimalFooter=document.createElement("div");
    minimalFooter.className="sunu-auth-minimal-footer";
    minimalFooter.hidden=true;

    const legal=document.createElement("a");
    legal.href="/legal/";
    legal.textContent="Informations juridiques";

    minimalFooter.append(
        legal,
        document.createElement("br"),
        document.createTextNode("SunuShop Marketplace")
    );

    if(footer) footer.after(minimalFooter);

    let previouslyActive=false;

    function updateAuthDesign(){

        const active=
            !account.hidden &&
            !guest.hidden &&
            !window.MarketplaceAPI.connected();

        document.body.classList.toggle(
            "sunu-auth-active",active
        );

        minimalFooter.hidden=!active;

        if(previouslyActive && !active){
            clearSecrets();
        }

        previouslyActive=active;

        const step=steps[current];

        progressTrack.hidden=!step;

        if(step){

            const percent=Math.round(
                step[0]/step[1]*100
            );

            progressFill.style.width=percent+"%";

            progressTrack.setAttribute(
                "aria-valuemin","0"
            );

            progressTrack.setAttribute(
                "aria-valuemax","100"
            );

            progressTrack.setAttribute(
                "aria-valuenow",String(percent)
            );
        }

        for(const button of panel.querySelectorAll("button")){

            const drawings=[...button.querySelectorAll("svg")];

            if(drawings.length>1){

                const selected=drawings.find(svg=>
                    !svg.classList.contains("sunu-svg-icon")
                ) || drawings[0];

                selected.classList.add("sunu-svg-icon");

                for(const drawing of drawings){
                    if(drawing!==selected) drawing.remove();
                }
            }

            if(button.classList.contains("sunu-auth-eye")){

                const drawing=button.querySelector("svg");

                if(drawing){
                    drawing.classList.add("sunu-svg-icon");
                }
            }
        }
    }

    let designScheduled=false;

    function scheduleAuthDesign(){

        if(designScheduled) return;

        designScheduled=true;

        requestAnimationFrame(()=>{

            designScheduled=false;

            updateAuthDesign();
        });
    }

    new MutationObserver(scheduleAuthDesign).observe(
        account,{
            childList:true,
            subtree:true,
            attributes:true,
            attributeFilter:["hidden","data-auth-screen"]
        }
    );

    window.addEventListener(
        "session-expired",scheduleAuthDesign
    );

    window.addEventListener("pagehide",clearSecrets);

    scheduleAuthDesign();


    /* SUNUSHOP_AUTH_FINITIONS_41N9 */

    screens.registerName[2]=
        "Comment vous appelez-vous\u00a0?";

    screens.forgot[2]=
        "Mot de passe oubli\u00e9\u00a0?";

    screens.verify[3]=
        "Saisissez le code re\u00e7u par e-mail.";

    screens.verify[4]=
        "Inscription - \u00c9tape 4 sur 4";

    screens.resetToken[3]=
        "Saisissez le code temporaire re\u00e7u par e-mail.";

    screens.forgot[4]=
        "R\u00e9cup\u00e9ration - \u00c9tape 1 sur 4";

    screens.forgotSent[4]=
        "R\u00e9cup\u00e9ration - \u00c9tape 2 sur 4";

    screens.resetToken[4]=
        "R\u00e9cup\u00e9ration - \u00c9tape 3 sur 4";

    screens.resetPassword[4]=
        "R\u00e9cup\u00e9ration - \u00c9tape 4 sur 4";

    let lastFinishedScreen=null;

    function applyAuthFinishes(){

        for(const label of panel.querySelectorAll("label")){

            const walker=document.createTreeWalker(
                label,NodeFilter.SHOW_TEXT
            );

            while(walker.nextNode()){

                const node=walker.currentNode;

                const value=node.nodeValue.replace(
                    /Jeton/g,"Code"
                ).replace(
                    /jeton/g,"code"
                );

                if(value!==node.nodeValue){
                    node.nodeValue=value;
                }
            }
        }

        for(const button of panel.querySelectorAll("button")){

            for(const node of button.childNodes){

                if(node.nodeType!==Node.TEXT_NODE) continue;

                const value=node.nodeValue.replace(
                    /jeton/g,"code"
                );

                if(value!==node.nodeValue){
                    node.nodeValue=value;
                }
            }

            const text=button.textContent.trim();

            const direction=
                text==="Retour" ? "left" :
                text==="Continuer" ? "right" : null;

            if(!direction) continue;

            const drawings=[...button.querySelectorAll("svg")];

            let svg=drawings[0];

            if(!svg){

                svg=document.createElementNS(
                    "http://www.w3.org/2000/svg","svg"
                );

                button.prepend(svg);
            }

            for(const drawing of drawings.slice(1)){
                drawing.remove();
            }

            svg.classList.add("sunu-svg-icon");

            svg.setAttribute("viewBox","0 0 24 24");
            svg.setAttribute("fill","none");
            svg.setAttribute("stroke","currentColor");
            svg.setAttribute("stroke-width","1.8");
            svg.setAttribute("stroke-linecap","round");
            svg.setAttribute("stroke-linejoin","round");
            svg.setAttribute("aria-hidden","true");

            if(svg.dataset.authDirection!==direction){

                svg.innerHTML=direction==="left"
                    ? '<path d="M19 12H5m6-6-6 6 6 6"/>'
                    : '<path d="M5 12h14m-6-6 6 6-6 6"/>';

                svg.dataset.authDirection=direction;
            }
        }

        const active=
            !account.hidden &&
            !guest.hidden &&
            !window.MarketplaceAPI.connected();

        if(!active){

            lastFinishedScreen=null;
            return;
        }

        if(lastFinishedScreen!==current){

            lastFinishedScreen=current;

            window.scrollTo({
                top:0,
                left:0,
                behavior:"instant"
            });
        }
    }

    let finishesScheduled=false;

    function scheduleAuthFinishes(){

        if(finishesScheduled) return;

        finishesScheduled=true;

        requestAnimationFrame(()=>{

            finishesScheduled=false;

            applyAuthFinishes();
        });
    }

    new MutationObserver(scheduleAuthFinishes).observe(
        account,{
            childList:true,
            subtree:true,
            attributes:true,
            attributeFilter:["hidden","data-auth-screen"]
        }
    );

    scheduleAuthFinishes();


    /* SUNUSHOP_AUTH_LIFECYCLE_41N10 */

    document.addEventListener("click",event=>{

        if(!busy || account.hidden || guest.hidden){
            return;
        }

        const target=event.target;

        if(!(target instanceof Element)) return;

        const navigation=target.closest(
            "[data-page],a[href]"
        );

        if(!navigation) return;

        event.preventDefault();
        event.stopImmediatePropagation();

    },true);

    window.addEventListener("pageshow",event=>{

        if(event.persisted && !busy){
            restart();
        }
    });

    document.addEventListener("visibilitychange",()=>{

        if(!document.hidden) return;

        for(const form of Object.values(forms)){

            for(const input of form.querySelectorAll(
                'input[name="password"],'+
                'input[name="confirmPassword"]'
            )){

                input.type="password";

                const toggle=input.parentElement
                    .querySelector(".sunu-auth-eye");

                if(toggle){

                    toggle.setAttribute(
                        "aria-pressed","false"
                    );

                    toggle.setAttribute(
                        "aria-label",
                        "Afficher le mot de passe"
                    );
                }
            }
        }
    });

    render("welcome");

})();