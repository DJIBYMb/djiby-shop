"use strict";
const claimsSection=document.getElementById("orders");
const claimsPanel=document.createElement("section");
claimsPanel.id="sunu-claims-panel";
claimsPanel.className="sunu-claims-panel";
claimsSection.append(claimsPanel);
window.sunuClaims=window.createSunuClaimsPanel("client",api);
window.addEventListener("session-expired",()=>window.sunuClaims.clear());
document.addEventListener("click",event=>{
 const control=event.target.closest("[data-page],#logout");
 if(control && control.dataset.page!=="orders") window.sunuClaims.clear();
},true);

/* SUNUSHOP_CLAIMS_26F */
