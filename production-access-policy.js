"use strict";

const readMethods=new Set([
    "GET",
    "HEAD",
    "OPTIONS"
]);

/*
 * Liste positive : seules les operations
 * explicitement autorisees peuvent passer.
 *
 * Les controles d'authentification,
 * de permissions et de propriete existants
 * restent obligatoires.
 */

const allowed=[
    {
        methods:["PATCH"],
        path:/^\/api\/v3\/seller\/shops\/[1-9][0-9]*$/
    },
    {
        methods:["POST"],
        path:/^\/api\/v3\/seller\/shops\/[1-9][0-9]*\/images\/(?:logo|banner)$/
    },
    {
        methods:["DELETE"],
        path:/^\/api\/v3\/seller\/products\/[1-9][0-9]*\/images\/[1-9][0-9]*$/
    },
    {
        methods:["POST"],
        path:/^\/api\/v3\/seller\/promotions$/
    },
    {
        methods:["PATCH"],
        path:/^\/api\/v3\/(?:seller|admin)\/promotions\/[1-9][0-9]*\/disable$/
    },
    {
        methods:["POST"],
        path:/^\/api\/v3\/addresses$/
    },
    {
        methods:["PUT","DELETE"],
        path:/^\/api\/v3\/addresses\/[1-9][0-9]*$/
    },
    {
        methods:["PATCH"],
        path:/^\/api\/v3\/addresses\/[1-9][0-9]*\/default$/
    },
    {
        methods:["PUT"],
        path:/^\/api\/v3\/seller\/shops\/[1-9][0-9]*\/delivery-rates$/
    },
    {
        methods:["POST"],
        path:/^\/api\/v3\/delivery\/quote$/
    },
    {
        methods:["PATCH"],
        path:/^\/api\/v3\/admin\/messaging\/reports\/[1-9][0-9]*$/
    },
    {
        methods:["POST"],
        path:/^\/api\/v2\/products\/[1-9][0-9]*\/reviews$/
    },
    {
        methods:["POST"],
        path:/^\/api\/v3\/messaging\/conversations$/
    },
    {
        methods:["POST"],
        path:/^\/api\/v3\/messaging\/conversations\/[1-9][0-9]*\/(?:messages|report)$/
    },
    {
        methods:["PUT"],
        path:/^\/api\/v3\/messaging\/conversations\/[1-9][0-9]*\/(?:read|block)$/
    },
    {
        methods:["POST"],
        path:/^\/api\/v3\/messaging\/conversations\/[1-9][0-9]*\/images$/
    },

    {
        methods:["POST"],
        path:/^\/api\/auth\/password\/change$/
    },
    {
        methods:["POST"],
        path:/^\/api\/auth\/mfa\/(?:setup|confirm)$/
    },
    {
        methods:["DELETE"],
        path:/^\/api\/auth\/sessions(?:\/[1-9][0-9]*)?$/
    },
    {
        methods:["POST"],
        path:/^\/api\/seller$/
    },
    {
        methods:["POST"],
        path:/^\/api\/shops$/
    },
    {
        methods:["POST"],
        path:/^\/api\/products$/
    },
    {
        methods:["PATCH","DELETE"],
        path:/^\/api\/v2\/products\/[1-9][0-9]*$/
    },
    {
        methods:["POST"],
        path:/^\/api\/v2\/products\/[1-9][0-9]*\/images$/
    },
    {
        methods:["PATCH"],
        path:/^\/api\/admin\/sellers\/[1-9][0-9]*$/
    },
    {
        methods:["PATCH"],
        path:/^\/api\/admin\/products\/[1-9][0-9]*$/
    },
    {
        methods:["PATCH"],
        path:/^\/api\/v2\/notifications\/[1-9][0-9]*$/
    },
    {
        methods:["POST"],
        path:/^\/api\/v3\/legal\/consents$/
    },

    {
        methods:["POST"],
        path:/^\/api\/auth\/(?:register|login|logout)$/
    },
    {
        methods:["POST"],
        path:/^\/api\/auth\/mfa\/login$/
    },
    {
        methods:["POST"],
        path:/^\/api\/auth\/email\/(?:verify|resend)$/
    },
    {
        methods:["POST"],
        path:/^\/api\/auth\/password\/(?:forgot|reset)$/
    },
    {
        methods:["PUT","DELETE"],
        path:/^\/api\/v2\/cart\/[1-9][0-9]*$/
    },
    {
        methods:["PUT","DELETE"],
        path:/^\/api\/v2\/favorites\/[1-9][0-9]*$/
    }
];

const financialSegments=new Set([
    "checkout",
    "payment",
    "payments",
    "simulate",
    "simulation",
    "stripe",
    "stripe-test",
    "wave",
    "wallet",
    "withdrawal",
    "withdrawals",
    "payout",
    "payouts",
    "refund",
    "refunds",
    "reconcile",
    "shipment",
    "shipments",
    "pickup"
]);

function decide(method,rawPath){

    method=String(method).toUpperCase();

    if(typeof rawPath!=="string"){

        return false;
    }

    // Refus des chemins ambigus ou encodes.
    if(
        !rawPath.startsWith("/") ||
        /[%\\\x00-\x20]/.test(rawPath) ||
        rawPath.includes("//") ||
        rawPath.split("/").some(
            value=>value==="." || value===".."
        )
    ){

        return false;
    }

    const normalized=rawPath.toLowerCase();

    if(readMethods.has(method)){

        return true;
    }

    const segments=normalized.split("/");

    if(segments.some(
        value=>financialSegments.has(value)
    )){

        return false;
    }

    return allowed.some(rule=>

        rule.methods.includes(method) &&
        rule.path.test(normalized)
    );
}

function middleware(req,res,next){

    const pathname=String(
        req.originalUrl || req.url || ""
    ).split("?")[0];

    if(decide(req.method,pathname)){

        return next();
    }

    return res.status(503).json({
        error:"SUNUSHOP_COMMERCIAL_OPERATIONS_PAUSED",
        realPaymentsEnabled:false,
        operationEnabled:false
    });
}

module.exports=Object.freeze({
    decide,
    middleware
});