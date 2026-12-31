"use strict";
window.sunuMessaging=window.createSunuMessaging(api);
window.addEventListener("seller-session-expired",()=>window.sunuMessaging.clear());
