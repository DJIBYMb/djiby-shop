"use strict";

const fs=require("node:fs");
const path=require("node:path");

const production=
    process.env.NODE_ENV==="production";

const root=__dirname;

const configuredDirectory=
    process.env.SUNUSHOP_DATA_DIR;

if(production && !configuredDirectory){

    throw new Error(
        "SUNUSHOP_DATA_DIR_REQUIRED"
    );
}

if(configuredDirectory &&
   !path.isAbsolute(configuredDirectory)){

    throw new Error(
        "SUNUSHOP_DATA_DIR_MUST_BE_ABSOLUTE"
    );
}

const dataDirectory=configuredDirectory
    ? path.resolve(configuredDirectory)
    : path.join(root,"database");

const databaseFile=configuredDirectory
    ? path.join(dataDirectory,"sunushop.sqlite")
    : path.join(dataDirectory,"marketplace-test.sqlite");

const uploadDirectory=configuredDirectory
    ? path.join(dataDirectory,"uploads")
    : path.join(root,"uploads");

const port=Number(
    process.env.PORT ||
    process.env.MARKETPLACE_PORT ||
    3300
);

if(!Number.isInteger(port) ||
   port<1 ||
   port>65535){

    throw new Error("INVALID_SERVER_PORT");
}

const host=production
    ? "0.0.0.0"
    : "127.0.0.1";

if(production){

    const forbidden=[
        "MARKETPLACE_REAL_PAYMENTS_ENABLED",
        "SUNUSHOP_REAL_PAYMENTS_ENABLED",
        "SUNUSHOP_STRIPE_TEST_ENABLED",
        "MARKETPLACE_STRIPE_ENABLED",
        "MARKETPLACE_WAVE_ENABLED",
        "MARKETPLACE_SMTP_ENABLED",
        "MARKETPLACE_COMMERCIAL_EMAIL_ENABLED"
    ];

    for(const name of forbidden){

        const value=process.env[name];

        if(value!==undefined &&
           !/^(false|0)$/i.test(value)){

            throw new Error(
                "PRODUCTION_FEATURE_DISABLED:"+name
            );
        }
    }

    if(!fs.existsSync(dataDirectory)){

        throw new Error(
            "PERSISTENT_DATA_DIRECTORY_NOT_FOUND"
        );
    }

    if(!fs.statSync(dataDirectory).isDirectory()){

        throw new Error(
            "INVALID_PERSISTENT_DATA_DIRECTORY"
        );
    }
}

module.exports=Object.freeze({
    production,
    dataDirectory,
    databaseFile,
    uploadDirectory,
    port,
    host
});