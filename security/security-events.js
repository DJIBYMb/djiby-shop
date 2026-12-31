"use strict";

const allowed = new Set([
    "RATE_LIMIT",
    "INVALID_JSON",
    "INVALID_IMAGE",
    "LOGIN_FAILED",
    "ADMIN_DENIED",
    "SESSION_DENIED",
    "SECURITY_ERROR"
]);

function recordSecurityEvent(event,req){

    if(!allowed.has(event))
        event="SECURITY_ERROR";

    const entry = {
        timestamp:new Date().toISOString(),
        event,
        method:req.method,
        userId:Number.isSafeInteger(req.user?.id)
            ? req.user.id
            : null
    };

    console.warn(
        "[MARKETPLACE_SECURITY] "+JSON.stringify(entry)
    );

}

module.exports={recordSecurityEvent};