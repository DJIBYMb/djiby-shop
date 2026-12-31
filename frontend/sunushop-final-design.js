
/* SUNUSHOP_FINAL_DESIGN_JS_30J2 */

(function(){

    "use strict";

    function initialize(){

        const footers=Array.from(
            document.querySelectorAll("body footer")
        );

        if(footers.length===0) return;

        if(
            document.querySelector(
                ".sunu-final-footer"
            )
        ) return;

        /*
         * Only merge ordinary static page footers.
         * Do not move interactive or dynamic controls.
         */

        const unsafe=footers.some(footer=>

            footer.parentElement!==document.body ||

            footer.querySelector(
                "form,button,input,select,textarea,"+
                "script,dialog,iframe,footer,"+
                "[contenteditable],[onclick],[id]"
            ) ||

            footer.hasAttribute("id") ||

            footer.hasAttribute("hidden") ||

            footer.hasAttribute("onclick") ||

            footer.hasAttribute("role") ||

            footer.hasAttribute("aria-live") ||

            footer.hasAttribute("data-page")
        );

        if(unsafe){

            document.documentElement.dataset
                .sunuFooterStatus="manual-review";

            return;
        }

        const merged=document.createElement("footer");

        merged.className="sunu-final-footer";

        const brand=document.createElement("div");

        brand.className="sunu-final-footer-brand";

        const logo=document.createElement("img");

        logo.src="/sunushop-favicon.svg";

        logo.alt="";

        logo.width=42;

        logo.height=42;

        const title=document.createElement("strong");

        title.textContent="SunuShop";

        brand.append(logo,title);

        const content=document.createElement("div");

        content.className="sunu-final-footer-content";

        for(const footer of footers){

            const group=document.createElement("div");

            group.className="sunu-final-footer-group";

            /*
             * Preserve the original content and classes.
             * Move existing nodes instead of rewriting
             * their HTML or recreating their links.
             */

            const inner=document.createElement("div");

            inner.className=footer.className;

            while(footer.firstChild){

                inner.appendChild(
                    footer.firstChild
                );
            }

            group.appendChild(inner);

            content.appendChild(group);
        }

        merged.append(brand,content);

        document.body.appendChild(merged);

        for(const footer of footers){

            footer.remove();
        }

        document.documentElement.dataset
            .sunuFooterStatus="merged";

        document.documentElement.dataset
            .sunuOriginalFooterCount=
                String(footers.length);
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
