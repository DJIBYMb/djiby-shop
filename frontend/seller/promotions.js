
"use strict";

(()=>{
    const panel=window.createSunuPromotions(
        "seller",api
    );

    const section=document.getElementById(
        "products"
    );

    if(!section)
        throw new Error("Section promotions introuvable");

    section.append(panel.root);

    document.addEventListener("click",event=>{

        const control=event.target.closest(
            "[data-page],#logout"
        );

        if(!control) return;

        if(control.dataset.page==="products"){

            panel.load();

        }else{

            panel.clear();
        }

    });

    window.addEventListener(
        "seller-session-expired",
        panel.clear
    );

    window.sunuPromotions=panel;
})();

/* SUNUSHOP_PROMOTIONS_27E */
