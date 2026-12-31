"use strict";

const fs=require("node:fs");
const path=require("node:path");
const {spawnSync}=require("node:child_process");

if(process.env.NODE_ENV!=="production"){

    throw new Error("PRODUCTION_MODE_REQUIRED");
}

const config=require("./production-config");

const secretNames=[
    "MARKETPLACE_AUTH_ENCRYPTION_KEY",
    "MARKETPLACE_ABUSE_HMAC_KEY",
    "SUNUSHOP_PICKUP_SECRET"
];

const values=[];

for(const name of secretNames){

    const value=process.env[name];

    if(
        typeof value!=="string" ||
        !/^[a-f0-9]{64}$/i.test(value)
    ){

        throw new Error(
            "INVALID_PRODUCTION_SECRET: "+name
        );
    }

    const bytes=Buffer.from(value,"hex");

    if(new Set(bytes).size<8){

        throw new Error(
            "WEAK_PRODUCTION_SECRET: "+name
        );
    }

    values.push(value.toLowerCase());
}

if(new Set(values).size!==values.length){

    throw new Error(
        "PRODUCTION_SECRETS_MUST_BE_INDEPENDENT"
    );
}

fs.accessSync(
    config.dataDirectory,
    fs.constants.R_OK | fs.constants.W_OK
);

const initializer=spawnSync(
    process.execPath,
    [
        path.join(
            __dirname,
            "database",
            "initialize-production.js"
        )
    ],
    {
        cwd:__dirname,
        env:process.env,
        stdio:"inherit"
    }
);

if(
    initializer.error ||
    initializer.status!==0
){

    throw new Error(
        "PRODUCTION_INITIALIZATION_FAILED"
    );
}

console.log(
    "SUNUSHOP_PRODUCTION_INITIALIZED"
);

require("./app.js");