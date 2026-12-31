"use strict";

const fs=require("node:fs");
const path=require("node:path");
const Database=require("better-sqlite3");

const config=require("../production-config");

if(!config.production){

    throw new Error(
        "PRODUCTION_MODE_REQUIRED"
    );
}

if(fs.existsSync(config.databaseFile)){

    const existing=new Database(
        config.databaseFile,
        {
            readonly:true,
            fileMustExist:true
        }
    );

    try{

        if(existing.pragma(
            "integrity_check",
            {simple:true}
        )!=="ok"){

            throw new Error(
                "EXISTING_DATABASE_INVALID"
            );
        }

        const tables=existing.prepare(`
            SELECT name
            FROM sqlite_master
            WHERE type='table'
        `).all();

        for(const name of [
            "marketplace_users",
            "marketplace_sessions",
            "marketplace_sellers",
            "marketplace_shops",
            "marketplace_products",
            "marketplace_audit_logs"
        ]){

            if(!tables.some(row=>row.name===name)){

                throw new Error(
                    "EXISTING_SCHEMA_INVALID:"+name
                );
            }
        }

        console.log(
            "BASE_EXISTANTE_CONSERVEE"
        );

    }finally{

        existing.close();
    }

}else{

    const schema=fs.readFileSync(
        path.join(
            __dirname,
            "schema-initial.sql"
        ),
        "utf8"
    );

    const db=new Database(config.databaseFile);

    try{

        db.pragma("foreign_keys = ON");
        db.pragma("journal_mode = WAL");

        db.transaction(()=>{

            db.exec(schema);

            if(db.pragma(
                "integrity_check",
                {simple:true}
            )!=="ok"){

                throw new Error(
                    "INITIAL_SCHEMA_INVALID"
                );
            }

            if(db.pragma(
                "foreign_key_check"
            ).length!==0){

                throw new Error(
                    "INITIAL_RELATIONS_INVALID"
                );
            }

        }).immediate();

        console.log(
            "NOUVELLE_BASE_INITIALISEE"
        );

    }finally{

        db.close();
    }
}

fs.mkdirSync(
    config.uploadDirectory,
    {recursive:true}
);

console.log("STOCKAGE_PRET");