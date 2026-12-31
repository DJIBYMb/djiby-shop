"use strict";

const rules=Object.freeze({

    "GET /api/admin/sellers":
        "sellers.read",

    "PATCH /api/admin/sellers/:id":
        "sellers.moderate",

    "GET /api/admin/products":
        "products.read",

    "PATCH /api/admin/products/:id":
        "products.moderate",

    "GET /api/v2/admin/commission":
        "commission.read",

    "PATCH /api/v2/admin/commission":
        "commission.update",

    "GET /api/v2/admin/users":
        "users.read",

    "PATCH /api/v2/admin/users/:id":
        "users.suspend",

    "GET /api/v2/admin/withdrawals":
        "withdrawals.read",

    "PATCH /api/v2/admin/withdrawals/:id":
        "withdrawals.approve",

    "GET /api/v2/admin/dashboard":
        "dashboard.read",

    "GET /api/v2/admin/audit":
        "audit.read"

});

function permissionFor(method,route){

    const key=method.toUpperCase()+" "+route;

    return Object.hasOwn(rules,key)
        ? rules[key]
        : null;

}

module.exports={rules,permissionFor};