
/* SUNUSHOP_SELLER_DESIGN_30G */

(function(){

    "use strict";

    function initialize(){

        const balance=document.getElementById(
            "balance-list"
        );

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

            const controls=document.querySelectorAll(
                ".workspace aside button[data-page]"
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

        function updateFinance(){

            if(!balance) return;

            for(const card of balance.children){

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
                    title==="solde disponible" ||
                    title==="disponible"
                ){

                    kind="sunu-finance-available";

                }else if(
                    title==="solde a venir" ||
                    title==="a venir"
                ){

                    kind="sunu-finance-upcoming";

                }else if(
                    title.includes("bloque") ||
                    title.includes("litige")
                ){

                    kind="sunu-finance-held";
                }

                for(const name of [
                    "sunu-finance-available",
                    "sunu-finance-upcoming",
                    "sunu-finance-held"
                ]){

                    const enabled=name===kind;

                    if(
                        card.classList.contains(name)
                        !==enabled
                    ){

                        card.classList.toggle(
                            name,enabled
                        );
                    }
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
                updateFinance();
            });
        }

        const observer=new MutationObserver(schedule);

        observer.observe(document.body,{

            childList:true,
            subtree:true,
            characterData:true,
            attributes:true,
            attributeFilter:[
                "hidden",
                "class",
                "style"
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
