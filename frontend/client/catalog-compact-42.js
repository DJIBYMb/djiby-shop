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

/* SUNUSHOP_CATEGORIES_43A */

(function(){

    "use strict";

    function initialize(){

        const home=document.getElementById("home");

        if(!home) return;

        const categories=home.querySelector(".categories");

        if(!categories) return;

        categories.classList.add("sunu-category-scroll-43");

        categories.setAttribute(
            "aria-label","Categories de produits"
        );

        categories.setAttribute("role","region");

        categories.tabIndex=0;

        const titles=new Set([
            "nos categories",
            "decouvrez nos produits"
        ]);

        function normalize(value){

            return value.normalize("NFD")
                .replace(/[\u0300-\u036f]/g,"")
                .trim()
                .toLowerCase();

        }

        function simplify(){

            for(const title of home.querySelectorAll("h1,h2,h3")){

                if(titles.has(normalize(title.textContent))){

                    title.classList.add(
                        "sunu-home-title-hidden-43"
                    );

                }

            }

        }

        categories.addEventListener("wheel",event=>{

            if(event.ctrlKey || event.shiftKey) return;

            if(Math.abs(event.deltaX)>Math.abs(event.deltaY))
                return;

            if(categories.scrollWidth<=categories.clientWidth)
                return;

            const before=categories.scrollLeft;

            const multiplier=event.deltaMode===1
                ? 16
                : event.deltaMode===2
                    ? categories.clientWidth
                    : 1;

            categories.scrollLeft+=event.deltaY*multiplier;

            if(categories.scrollLeft!==before){

                event.preventDefault();

            }

        },{passive:false});

        categories.addEventListener("keydown",event=>{

            if(event.target!==categories) return;

            if(event.key==="ArrowRight" ||
               event.key==="ArrowLeft"){

                event.preventDefault();

                categories.scrollBy({
                    left:event.key==="ArrowRight"?120:-120,
                    behavior:"auto"
                });

            }

        });

        categories.addEventListener("focusin",event=>{

            const control=event.target.closest("button,a");

            if(!control) return;

            const a=control.getBoundingClientRect();
            const b=categories.getBoundingClientRect();

            if(a.left<b.left){

                categories.scrollLeft+=a.left-b.left-6;

            }else if(a.right>b.right){

                categories.scrollLeft+=a.right-b.right+6;

            }

        });

        const observer=new MutationObserver(simplify);

        observer.observe(home,{
            childList:true,
            subtree:true,
            characterData:true
        });

        simplify();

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

/* SUNUSHOP_CATALOG_HORIZONTAL_45A */

(function(){

    "use strict";

    function initialize(){

        const catalog=document.getElementById("catalog");

        const filters=document.getElementById(
            "sunu-catalog-filters"
        );

        if(!catalog || !filters) return;

        if(filters.dataset.sunuHorizontal45==="1") return;

        const search=document.getElementById(
            "sunu-filter-search"
        );

        const count=document.getElementById(
            "sunu-filter-count"
        );

        const controls=[
            "sunu-filter-category",
            "sunu-filter-currency",
            "sunu-filter-sort",
            "sunu-filter-stock",
            "sunu-filter-promo",
            "sunu-filter-reset"
        ].map(id=>document.getElementById(id));

        if(!search || !count || controls.some(el=>!el)) return;

        const searchLabel=search.closest("label");

        if(!searchLabel) return;

        catalog.classList.add("sunu-catalog-compact-45");

        filters.classList.add("sunu-filters-compact-45");

        searchLabel.classList.add("sunu-filter-search-hidden-45");

        const row=document.createElement("div");

        row.className="sunu-filter-scroll-45";

        row.setAttribute("role","region");

        row.setAttribute("aria-label","Filtres du catalogue");

        row.tabIndex=0;

        filters.insertBefore(row,count);

        controls.forEach(control=>{

            const wrapper=control.closest("label") || control;

            row.appendChild(wrapper);

        });

        row.addEventListener("wheel",event=>{

            if(event.ctrlKey) return;

            if(row.scrollWidth<=row.clientWidth) return;

            if(Math.abs(event.deltaX)>Math.abs(event.deltaY)) return;

            const before=row.scrollLeft;

            const factor=event.deltaMode===1 ? 16 :
                event.deltaMode===2 ? row.clientWidth : 1;

            row.scrollLeft+=event.deltaY*factor;

            if(row.scrollLeft!==before && event.cancelable){

                event.preventDefault();

            }

        },{passive:false});

        row.addEventListener("keydown",event=>{

            if(event.target!==row) return;

            if(event.key==="ArrowRight"){

                event.preventDefault();

                row.scrollBy({left:150,behavior:"smooth"});

            }

            if(event.key==="ArrowLeft"){

                event.preventDefault();

                row.scrollBy({left:-150,behavior:"smooth"});

            }

        });

        row.addEventListener("focusin",event=>{

            if(event.target===row) return;

            const target=event.target.getBoundingClientRect();

            const bounds=row.getBoundingClientRect();

            if(target.right>bounds.right){

                row.scrollLeft+=target.right-bounds.right+8;

            }

            if(target.left<bounds.left){

                row.scrollLeft-=bounds.left-target.left+8;

            }

        });

        filters.dataset.sunuHorizontal45="1";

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


/* SUNUSHOP_SEARCH_SYNC_45C5C */

(function(){

    "use strict";

    function initialize(){

        const form=document.getElementById("search-form");

        const main=document.getElementById("search");

        const secondary=document.getElementById(
            "sunu-filter-search"
        );

        const reset=document.getElementById(
            "sunu-filter-reset"
        );

        if(!form || !main || !secondary || !reset){

            return;

        }

        if(form.dataset.sunuSearchSync45==="1"){

            return;

        }

        /* SUNUSHOP_SEARCH_COMPLETE_45C5F */

        form.addEventListener("submit",event=>{

            const catalog=document.getElementById("catalog");

            const currency=document.getElementById(
                "sunu-filter-currency"
            );

            if(!catalog || !currency){

                secondary.value=main.value.trim();

                return;

            }

            event.preventDefault();

            event.stopImmediatePropagation();

            secondary.value=main.value.trim();

            for(const page of document.querySelectorAll(".page")){

                page.hidden=page.id!=="catalog";

            }

            window.scrollTo(0,0);

            currency.dispatchEvent(
                new Event("change",{bubbles:true})
            );

        },true);

        reset.addEventListener("click",()=>{

            main.value="";

            secondary.value="";

        },true);

        form.dataset.sunuSearchSync45="1";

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


/* SUNUSHOP_CATEGORY_SYNC_45C6E */

(function(){

    "use strict";

    function initialize(){

        const home=document.getElementById("home");
        const catalog=document.getElementById("catalog");
        const main=document.getElementById("search");
        const secondary=document.getElementById("sunu-filter-search");
        const category=document.getElementById("sunu-filter-category");

        if(!home || !catalog || !main || !secondary || !category){
            return;
        }

        if(home.dataset.sunuCategorySync45==="1"){
            return;
        }

        document.addEventListener("click",event=>{

            const target=event.target.closest("#home [data-category]");

            if(!target || !home.contains(target) || home.hidden){
                return;
            }

            const selected=target.dataset.category || "";

            event.preventDefault();
            event.stopImmediatePropagation();

            main.value="";
            secondary.value="";

            if(selected && !Array.from(category.options).some(
                option=>option.value===selected
            )){

                const option=document.createElement("option");

                option.value=selected;
                option.textContent=target.textContent.trim() || selected;

                category.append(option);

            }

            category.value=selected;

            for(const page of document.querySelectorAll(".page")){
                page.hidden=page.id!=="catalog";
            }

            window.scrollTo(0,0);

            category.dispatchEvent(
                new Event("change",{bubbles:true})
            );

        },true);

        home.dataset.sunuCategorySync45="1";

    }

    if(document.readyState==="loading"){

        document.addEventListener(
            "DOMContentLoaded",initialize,{once:true}
        );

    }else{

        initialize();

    }

})();
