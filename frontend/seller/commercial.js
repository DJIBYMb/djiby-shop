"use strict";
window.djibyCommercial = window.CommercialWorkspace({
    role:"seller",
    request:(url,options)=>api.request(url,options)
});
