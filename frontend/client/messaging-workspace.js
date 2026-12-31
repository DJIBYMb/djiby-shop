"use strict";
window.sunuMessaging=window.createSunuMessaging(api);
window.addEventListener("session-expired",()=>window.sunuMessaging.clear());
