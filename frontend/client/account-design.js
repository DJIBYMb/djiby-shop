
/* SUNUSHOP_ACCOUNT_DESIGN_30F */

(function(){

    "use strict";

    function initialize(){

        const account=document.getElementById("account");

        const guest=document.getElementById(
            "guest-account"
        );

        const profile=document.getElementById(
            "profile-name"
        );

        const shortcuts=document.getElementById(
            "sunu-account-shortcuts"
        );

        if(!account || !guest || !profile || !shortcuts){

            return;
        }

        function visible(element){

            if(!element || !element.isConnected){

                return false;
            }

            for(
                let current=element;
                current;
                current=current.parentElement
            ){

                if(current.hidden){

                    return false;
                }

                const style=getComputedStyle(current);

                if(
                    style.display==="none" ||
                    style.visibility==="hidden"
                ){

                    return false;
                }
            }

            return true;
        }

        const destinations=[
            {
                page:"orders",
                title:"Mes commandes",
                description:"Achats et suivi des livraisons"
            },
            {
                page:"favorites",
                title:"Mes favoris",
                description:"Retrouvez vos produits"
            },
            {
                page:"notifications",
                title:"Notifications",
                description:"Informations de votre compte"
            },
            {
                page:"messaging",
                title:"Messagerie",
                description:"Discutez avec les vendeurs"
            },
            {
                page:"security",
                title:"S\u00e9curit\u00e9",
                description:"Protection de votre compte"
            },
            {
                page:"cart",
                title:"Mon panier",
                description:"Articles et options de livraison"
            }
        ];

        const controls=[];

        function findOriginalControl(page){

            return [...document.querySelectorAll(
                "[data-page]"
            )].find(element=>

                element.dataset.page===page &&
                !shortcuts.contains(element) &&
                !element.disabled &&
                visible(element)

            );
        }

        for(const destination of destinations){

            const button=document.createElement("button");

            button.type="button";
            button.className="sunu-account-shortcut";
            button.hidden=true;

            const number=document.createElement("span");

            number.className="sunu-shortcut-number";

            number.textContent=String(
                controls.length+1
            ).padStart(2,"0");

            number.setAttribute("aria-hidden","true");

            const title=document.createElement("strong");

            title.textContent=destination.title;

            const description=document.createElement("small");

            description.textContent=destination.description;

            button.append(
                number,title,description
            );

            button.addEventListener("click",()=>{

                if(!visible(profile) || visible(guest)){

                    return;
                }

                const original=findOriginalControl(
                    destination.page
                );

                if(original){

                    original.click();
                }
            });

            shortcuts.append(button);

            controls.push({
                button,
                page:destination.page
            });
        }

        function update(){

            const connectedPresentation=
                visible(account) &&
                visible(profile) &&
                !visible(guest);

            let available=0;

            for(const control of controls){

                const enabled=
                    connectedPresentation &&
                    Boolean(
                        findOriginalControl(control.page)
                    );

                control.button.hidden=!enabled;

                if(enabled) available++;
            }

            shortcuts.hidden=
                !connectedPresentation ||
                available===0;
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

        const observer=new MutationObserver(records=>{

            if(records.every(record=>
                shortcuts.contains(record.target)
            )){

                return;
            }

            schedule();
        });

        observer.observe(document.body,{

            childList:true,
            subtree:true,
            attributes:true,
            attributeFilter:[
                "hidden",
                "class",
                "style",
                "disabled"
            ]
        });

        window.addEventListener(
            "pageshow",schedule
        );

        window.addEventListener(
            "session-expired",()=>{

                shortcuts.hidden=true;

                schedule();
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
