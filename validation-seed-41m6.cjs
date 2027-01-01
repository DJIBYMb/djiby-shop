"use strict";

const fs = require("node:fs");
const path = require("node:path");

async function main(){

    if(process.env.NODE_ENV !== "production"){
        throw new Error("MODE_INCORRECT");
    }

    if(process.env.RENDER_SERVICE_NAME !== "sunushop-validation-41m6"){
        throw new Error("SERVICE_NON_AUTORISE");
    }

    if(process.env.SUNUSHOP_DATA_DIR !== "/tmp/sunushop-validation"){
        throw new Error("STOCKAGE_NON_AUTORISE");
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

    const password = process.env.SUNUSHOP_VALIDATION_PASSWORD;

    if(!password || !/^[a-f0-9]{48}$/.test(password)){
        throw new Error("MOT_DE_PASSE_VALIDATION_INVALIDE");
    }

    const config = require("./production-config");

    const expected = "/tmp/sunushop-validation/sunushop.sqlite";

    if(config.databaseFile !== expected){
        throw new Error("BASE_NON_AUTORISEE");
    }

    if(fs.realpathSync(config.databaseFile) !== expected){
        throw new Error("CHEMIN_BASE_INVALIDE");
    }

    const Database = require("better-sqlite3");

    const {registerUser} = require("./services/register-user");

    const bcrypt = require("bcryptjs");

    const db = new Database(config.databaseFile,{
        fileMustExist:true
    });

    try{

        db.pragma("foreign_keys = ON");
        db.pragma("busy_timeout = 5000");

        const email = "client-41m6@example.invalid";

        let user = db.prepare(`
            SELECT id,first_name,last_name,status,email_verified
            FROM marketplace_users
            WHERE email=?
        `).get(email);

        if(!user){

            const created = await registerUser(db,{
                firstName:"Client",
                lastName:"Validation41M6",
                email,
                password,
                confirmPassword:password
            });

            user = db.prepare(`
                SELECT id,first_name,last_name,status,email_verified
                FROM marketplace_users
                WHERE id=?
            `).get(created.id);
        }

        if(
            !user ||
            user.first_name !== "Client" ||
            user.last_name !== "Validation41M6" ||
            user.status !== "active"
        ){
            throw new Error("IDENTITE_VALIDATION_INVALIDE");
        }

        require("./authentication/database/migrate-auth")(db);

        const admin = db.prepare(`
            SELECT user_id
            FROM marketplace_admin_accounts
            WHERE user_id=?
        `).get(user.id);

        if(admin){
            throw new Error("COMPTE_ADMIN_INTERDIT");
        }

        const mfa = db.prepare(`
            SELECT enabled
            FROM marketplace_user_2fa
            WHERE user_id=?
        `).get(user.id);

        if(mfa?.enabled === 1){
            throw new Error("COMPTE_MFA_NON_AUTORISE");
        }

        const hash = await bcrypt.hash(password,12);

        db.transaction(()=>{

            db.prepare(`
                UPDATE marketplace_users
                SET email_verified=1,
                    password_hash=?,
                    updated_at=unixepoch()
                WHERE id=?
            `).run(hash,user.id);

            db.prepare(`
                DELETE FROM marketplace_sessions
                WHERE user_id=?
            `).run(user.id);

        }).immediate();

        const integrity = db.pragma("integrity_check",{
            simple:true
        });

        const foreignKeys = db.pragma("foreign_key_check");

        if(integrity !== "ok" || foreignKeys.length !== 0){
            throw new Error("INTEGRITE_SQLITE_INVALIDE");
        }

        console.log("VALIDATION_CLIENT_PRET");
        console.log("COMPTE_ADMIN : NON");
        console.log("EMAIL_FICTIF : OUI");
        console.log("EMAIL_VERIFIE_POUR_TEST : OUI");
        console.log("INTEGRITE_SQLITE : OK");
        console.log("CLES_ET_MOT_DE_PASSE_AFFICHES : NON");

    }finally{
        db.close();
    }
}

main().catch(error=>{
    console.error("VALIDATION_SEED_ERROR:",error.message);
    process.exitCode=1;
});