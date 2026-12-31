"use strict";
window.djibyCommercial = window.CommercialWorkspace({
    role:"admin",
    request:(url,options)=>api.request(url,options)
});
