"use strict";
window.djibyCommercial = window.CommercialWorkspace({
    role:"client",
    request:(url,options)=>api.request(url,options)
});
