
/* SUNUSHOP_ADMIN_DESIGN_30H */

(function(){

    "use strict";

    function initialize(){

        const workspace=document.getElementById(
            "workspace"
        );

        const finance=document.getElementById(
            "finance-summary-list"
        );

        if(!workspace) return;

        function normalize(value){

            return String(value || "")
                .normalize("NFD")
                .replace(/[\u0300-\u036f]/g,"")
                .trim()
                .toLowerCase();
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

        function updateNavigation(){

            const controls=workspace.querySelectorAll(
                "aside button[data-page]"
            );

            for(const control of controls){

                const page=document.getElementById(
                    control.dataset.page
                );

                if(visible(page) && visible(control)){

                    if(
                        control.getAttribute("aria-current")
                        !=="page"
                    ){

                        control.setAttribute(
                            "aria-current","page"
                        );
                    }

                }else if(
                    control.hasAttribute("aria-current")
                ){

                    control.removeAttribute(
                        "aria-current"
                    );
                }
            }
        }

        const positive=new Set([
            "approuver",
            "valider",
            "activer",
            "reactiver",
            "accepter"
        ]);

        const sensitive=new Set([
            "rejeter",
            "refuser",
            "suspendre",
            "desactiver",
            "supprimer",
            "archiver",
            "bloquer"
        ]);

        function updateActions(){

            if(!visible(workspace)) return;

            for(const button of workspace.querySelectorAll(
                "main .page:not([hidden]) button"
            )){

                const text=normalize(
                    button.textContent
                );

                button.classList.toggle(
                    "sunu-admin-positive",
                    positive.has(text)
                );

                button.classList.toggle(
                    "sunu-admin-sensitive",
                    sensitive.has(text)
                );
            }
        }

        function updateFinance(){

            if(!finance) return;

            for(const card of finance.children){

                const heading=card.querySelector(
                    "h2,h3,h4"
                );

                const title=normalize(
                    heading
                        ? heading.textContent
                        : ""
                );

                let kind="";

                if(
                    title.includes("deficit") ||
                    title.includes("ecart")
                ){

                    kind="sunu-admin-deficit";

                }else if(
                    title.includes("bloque") ||
                    title.includes("reserve") ||
                    title.includes("litige") ||
                    title.includes("remboursement")
                ){

                    kind="sunu-admin-hold";

                }else if(
                    title.includes("disponible") ||
                    title.includes("commission")
                ){

                    kind="sunu-admin-money";
                }

                for(const name of [
                    "sunu-admin-money",
                    "sunu-admin-hold",
                    "sunu-admin-deficit"
                ]){

                    card.classList.toggle(
                        name,
                        name===kind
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

                updateNavigation();
                updateActions();
                updateFinance();
            });
        }

        const observer=new MutationObserver(schedule);

        observer.observe(workspace,{

            childList:true,
            subtree:true,
            characterData:true,
            attributes:true,
            attributeFilter:[
                "hidden",
                "style",
                "disabled"
            ]
        });

        window.addEventListener(
            "pageshow",schedule
        );

        window.addEventListener(
            "session-expired",schedule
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
