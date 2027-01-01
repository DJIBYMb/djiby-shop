"use strict";

const path = require("node:path");
const {spawnSync} = require("node:child_process");

if(
    process.env.NODE_ENV !== "production" ||
    process.env.RENDER_SERVICE_NAME !== "sunushop-validation-41m6" ||
    process.env.SUNUSHOP_DATA_DIR !== "/tmp/sunushop-validation"
){
    throw new Error("ENVIRONNEMENT_VALIDATION_OBLIGATOIRE");
}

const flags = [
    "MARKETPLACE_REAL_PAYMENTS_ENABLED",
    "SUNUSHOP_REAL_PAYMENTS_ENABLED",
    "SUNUSHOP_STRIPE_TEST_ENABLED",
    "MARKETPLACE_STRIPE_ENABLED",
    "MARKETPLACE_WAVE_ENABLED",
    "MARKETPLACE_SMTP_ENABLED",
    "MARKETPLACE_COMMERCIAL_EMAIL_ENABLED"
];

for(const flag of flags){
    if(process.env[flag] !== "false"){
        throw new Error("PROTECTION_INVALIDE:"+flag);
    }
}

function run(file){

    const result = spawnSync(
        process.execPath,
        [path.join(__dirname,file)],
        {
            cwd:__dirname,
            env:process.env,
            stdio:"inherit"
        }
    );

    if(result.error || result.status !== 0){
        throw new Error("VALIDATION_START_FAILED:"+file);
    }
}

run("database/initialize-production.js");
run("validation-seed-41m6.cjs");

delete process.env.SUNUSHOP_VALIDATION_PASSWORD;

console.log("VALIDATION_SEED_TERMINE");

require("./start-production.js");