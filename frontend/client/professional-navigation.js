"use strict";

/* SUNUSHOP_NAVIGATION_40Q7 */

(function(){

    function synchronize(){

        const pages=Array.from(
            document.querySelectorAll(".page")
        );

        const visible=pages.find(page=>!page.hidden);

        if(!visible)return;

        const active=visible.id;

        const controls=document.querySelectorAll(
            "nav [data-page],"+
            "nav [data-target],"+
            "nav button[onclick],"+
            "nav a[href^='#']"
        );

        for(const control of controls){

            const onclick=control.getAttribute("onclick")||"";

            const match=onclick.match(
                /showPage\(\s*['"]([^'"]+)['"]/
            );

            const target=
                control.dataset.page ||
                control.dataset.target ||
                (match ? match[1] : "") ||
                (control.getAttribute("href")||"")
                    .replace(/^#/,"");

            if(!pages.some(page=>page.id===target))
                continue;

            const selected=target===active;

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

    function initialize(){

        const observer=new MutationObserver(synchronize);

        for(const page of document.querySelectorAll(".page")){

            observer.observe(page,{
                attributes:true,
                attributeFilter:["hidden"]
            });

        }

        synchronize();
    }

    if(document.readyState==="loading"){

        document.addEventListener(
            "DOMContentLoaded",initialize,{once:true}
        );

    }else{

        initialize();

    }

})();