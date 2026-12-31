
/* SUNUSHOP_PRODUCT_DESIGN_30D */

(function(){

    "use strict";

    function initialize(){

        const root=document.getElementById(
            "product-detail"
        );

        const stock=document.getElementById(
            "detail-stock"
        );

        const gallery=document.getElementById(
            "detail-gallery"
        );

        const container=document.getElementById(
            "detail-image-container"
        );

        if(!root || !stock || !gallery || !container){

            return;
        }

        function updateGallery(){

            const main=container.querySelector(
                "img.detail-main-image"
            );

            for(const control of gallery.querySelectorAll(
                "button"
            )){

                const thumbnail=control.querySelector("img");

                const selected=Boolean(
                    main &&
                    thumbnail &&
                    main.src===thumbnail.src
                );

                const value=selected?"true":"false";

                if(control.getAttribute("aria-pressed")!==value){

                    control.setAttribute(
                        "aria-pressed",
                        value
                    );
                }
            }
        }

        function updateStock(){

            const value=stock.textContent
                .normalize("NFD")
                .replace(/[\u0300-\u036f]/g,"")
                .trim()
                .toLowerCase();

            let state="";

            if(
                /rupture|indisponible|epuise/.test(value) ||
                /\bstock\s*:\s*0\b/.test(value) ||
                /\b0\s+(article|produit|unite)/.test(value)
            ){

                state="unavailable";

            }else if(
                /\ben stock\b|\bdisponible\b/.test(value) ||
                /\bstock\s*:\s*[1-9][0-9]*\b/.test(value)
            ){

                state="available";
            }

            if(state){

                stock.dataset.availability=state;

            }else{

                delete stock.dataset.availability;
            }
        }

        let scheduled=false;

        function update(){

            scheduled=false;

            updateGallery();
            updateStock();
        }

        function schedule(){

            if(scheduled) return;

            scheduled=true;

            requestAnimationFrame(update);
        }

        const observer=new MutationObserver(schedule);

        for(const target of [
            stock,gallery,container
        ]){

            observer.observe(target,{

                childList:true,
                subtree:true,
                characterData:true,
                attributes:true,
                attributeFilter:["src"]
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
