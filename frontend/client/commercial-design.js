
/* SUNUSHOP_COMMERCIAL_NAVIGATION_30C */

(function(){

    "use strict";

    function initialize(){

        const nav=document.querySelector(
            ".navigation"
        );

        const main=document.querySelector(
            "main"
        );

        if(!nav || !main) return;

        let scheduled=false;

        function update(){

            scheduled=false;

            const pages=Array.from(
                main.querySelectorAll(".page")
            );

            const visible=pages.find(page=>
                !page.hidden &&
                getComputedStyle(page).display!=="none"
            );

            if(!visible) return;

            let current=visible.id;

            if(current==="catalog" ||
               current==="product-detail"){

                current="home";
            }

            if([
                "orders",
                "notifications",
                "security",
                "seller"
            ].includes(current)){

                current="account";
            }

            for(const button of nav.querySelectorAll(
                "[data-page]"
            )){

                if(button.dataset.page===current){

                    button.setAttribute(
                        "aria-current",
                        "page"
                    );

                }else{

                    button.removeAttribute(
                        "aria-current"
                    );
                }
            }
        }

        function schedule(){

            if(scheduled) return;

            scheduled=true;

            requestAnimationFrame(update);
        }

        const observer=new MutationObserver(
            schedule
        );

        for(const page of main.querySelectorAll(
            ".page"
        )){

            observer.observe(page,{

                attributes:true,

                attributeFilter:[
                    "hidden","class","style"
                ]
            });
        }

        window.addEventListener(
            "pageshow",
            schedule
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
