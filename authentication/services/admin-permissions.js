"use strict";

const permissions=Object.freeze([

    "dashboard.read",

    "users.read",

    "users.suspend",

    "sellers.read",

    "sellers.moderate",

    "products.read",

    "products.moderate",

    "orders.read",

    "withdrawals.read",

    "withdrawals.approve",

    "commission.read",

    "commission.update",

    "audit.read",

    "admins.manage"

]);

const roles=Object.freeze({

    super_admin:Object.freeze([...permissions]),

    moderator:Object.freeze([

        "dashboard.read",

        "users.read",

        "sellers.read",

        "sellers.moderate",

        "products.read",

        "products.moderate"

    ]),

    finance:Object.freeze([

        "dashboard.read",

        "orders.read",

        "withdrawals.read",

        "withdrawals.approve",

        "commission.read"

    ]),

    support:Object.freeze([

        "dashboard.read",

        "users.read"

    ])

});

function validRole(role){

    return typeof role==="string" &&
        Object.hasOwn(roles,role);

}

function validPermission(permission){

    return permissions.includes(permission);

}

function permissionsFor(role){

    return validRole(role)

        ? [...roles[role]]

        : [];

}

function roleAllows(role,permission){

    return validRole(role) &&

        validPermission(permission) &&

        roles[role].includes(permission);

}

module.exports={

    permissions,

    roles,

    validRole,

    validPermission,

    permissionsFor,

    roleAllows

};