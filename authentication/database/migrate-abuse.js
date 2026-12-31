"use strict";

function migrateAbuse(db){

    db.transaction(()=>{

        db.exec(`

            CREATE TABLE IF NOT EXISTS marketplace_abuse_counters(

                action TEXT NOT NULL,

                scope TEXT NOT NULL,

                subject_hash TEXT NOT NULL,

                attempts INTEGER NOT NULL
                    CHECK(attempts>=0),

                window_started_at INTEGER NOT NULL,

                expires_at INTEGER NOT NULL,

                PRIMARY KEY(action,scope,subject_hash)

            );

            CREATE INDEX IF NOT EXISTS idx_mp_abuse_expiry

            ON marketplace_abuse_counters(expires_at);

        `);

    }).immediate();

}

module.exports=migrateAbuse;