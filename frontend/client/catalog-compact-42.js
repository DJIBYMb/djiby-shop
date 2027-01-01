(function(){

    "use strict";

    const selector =
        "#home-products > .card, #catalog-products > .card, #sunu-related-products > .card";

    const prepared = new WeakSet();

    function prepare(card){

        if(prepared.has(card)) return;

        const controls = [...card.querySelectorAll("button,a")];

        const detail = controls.find(control =>
            control.textContent.trim().toLowerCase()
                === "voir le produit"
        );

        if(!detail) return;

        const title = card.querySelector("h3");

        const gallery = card.querySelector(".sunu-card-gallery");

        const price = card.querySelector(".sunu-catalog-price")
            || card.querySelector(".price");

        if(!title || !gallery || !price) return;

        const allowed = new Set([title,gallery,price]);

        function open(){

            detail.click();

        }

        card.addEventListener("click",event=>{

            if(event.target.closest("button,a,input,select")) return;

            open();

        });

        card.addEventListener("keydown",event=>{

            if(event.target !== card) return;

            if(event.key==="Enter" || event.key===" "){

                event.preventDefault();

                open();

            }

        });

        for(const child of card.children){

            if(!allowed.has(child) &&
               !child.contains(detail)){

                child.classList.add("sunu-compact-hidden");

            }

        }

        detail.classList.add("sunu-compact-hidden");

        card.tabIndex=0;

        card.setAttribute("role","link");

        card.setAttribute(
            "aria-label",
            title.textContent.trim()
        );

        card.classList.add("sunu-compact-card");

        prepared.add(card);

    }

    function update(){

        document.querySelectorAll(selector).forEach(prepare);

    }

    function initialize(){

        let scheduled=false;

        function schedule(){

            if(scheduled) return;

            scheduled=true;

            requestAnimationFrame(()=>{

                scheduled=false;

                update();

            });

        }

        const observer=new MutationObserver(schedule);

        for(const id of ["home-products","catalog-products","product-detail"]){

            const container=document.getElementById(id);

            if(container){

                observer.observe(container,{
                    childList:true,
                    subtree:true
                });

            }

        }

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
/* SUNUSHOP_FINISH_42A5 */

(function(){

    "use strict";

    function initialize(){

        const searchButton=document.querySelector(
            "#search-form button[type='submit']"
        );

        if(searchButton){

            searchButton.setAttribute(
                "aria-label","Rechercher un produit"
            );

            searchButton.setAttribute(
                "title","Rechercher un produit"
            );

            for(const node of [...searchButton.childNodes]){

                if(node.nodeType===Node.TEXT_NODE &&
                   node.textContent.trim()){

                    const label=document.createElement("span");

                    label.className="sunu-search-label-42";

                    label.textContent=node.textContent;

                    node.replaceWith(label);

                }

            }

        }

        function synchronize(){

            const visible=[...document.querySelectorAll(".page")]
                .find(page=>!page.hidden);

            if(!visible) return;

            const target=visible.id==="product-detail"
                ? "catalog"
                : visible.id;

            const controls=document.querySelectorAll(
                "nav [data-page]"
            );

            for(const control of controls){

                const selected=control.dataset.page===target;

                control.classList.toggle(
                    "sunu-navigation-current",selected
                );

                control.classList.toggle(
                    "active",selected
                );

                if(selected){

                    control.setAttribute(
                        "aria-current","page"
                    );

                }else{

                    control.removeAttribute("aria-current");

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

        for(const page of document.querySelectorAll(".page")){

            observer.observe(page,{

                attributes:true,

                attributeFilter:["hidden"]

            });

        }

        for(const nav of document.querySelectorAll("nav")){

            observer.observe(nav,{

                childList:true,
                subtree:true

            });

        }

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
