"use strict";
const claimsSection=document.getElementById("finance");
const claimsPanel=document.createElement("section");
claimsPanel.id="sunu-claims-panel";
claimsPanel.className="sunu-claims-panel";
claimsSection.append(claimsPanel);
window.sunuClaims=window.createSunuClaimsPanel("admin",api);
window.addEventListener("admin-session-expired",()=>window.sunuClaims.clear());
document.addEventListener("click",event=>{
 const control=event.target.closest("[data-page],#logout");
 if(control && control.dataset.page!=="finance") window.sunuClaims.clear();
},true);

/* SUNUSHOP_CLAIMS_26F */
