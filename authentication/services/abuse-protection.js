"use strict";

const crypto=require("node:crypto");

const net=require("node:net");

const policies=require("./abuse-policy");

function createAbuseProtection(db){

    const key=process.env.MARKETPLACE_ABUSE_HMAC_KEY;

    if(typeof key!=="string" ||

       !/^[a-fA-F0-9]{64}$/.test(key)){

        throw new Error("Cle anti-abus absente ou invalide");

    }

    const secret=Buffer.from(key,"hex");

    function normalizeAccount(account){

        if(typeof account!=="string"){

            throw new Error("Compte invalide");

        }

        const value=account.trim().toLowerCase();

        if(!value || value.length>254){

            throw new Error("Compte invalide");

        }

        return value;

    }

    function normalizeIp(ip){

        if(typeof ip!=="string"){

            throw new Error("Adresse IP invalide");

        }

        let value=ip.trim().toLowerCase();

        if(value.startsWith("::ffff:") &&

           net.isIP(value.slice(7))===4){

            value=value.slice(7);

        }

        const version=net.isIP(value);

        if(version===0){

            throw new Error("Adresse IP invalide");

        }

        if(version===6){

            if(value.includes("%")){

                throw new Error("Adresse IP invalide");

            }

            value=new URL(

                "http://["+value+"]/"

            ).hostname.slice(1,-1);

        }

        return value;

    }

    function subjectHash(scope,value){

        return crypto.createHmac(

            "sha256",secret

        ).update(

            scope+"\0"+value

        ).digest("hex");

    }

    function getPolicy(action){

        if(typeof action!=="string" ||

           !Object.hasOwn(policies,action)){

            throw new Error("Action anti-abus inconnue");

        }

        return policies[action];

    }

    function read(action,scope,hash,now){

        const row=db.prepare(`

            SELECT attempts,expires_at

            FROM marketplace_abuse_counters

            WHERE action=?

            AND scope=?

            AND subject_hash=?

        `).get(action,scope,hash);

        if(!row || row.expires_at<=now){

            return {

                attempts:0,

                expires_at:0

            };

        }

        return row;

    }

    function increment(action,scope,hash,now,duration){

        db.prepare(`

            INSERT INTO marketplace_abuse_counters

            (
                action,
                scope,
                subject_hash,
                attempts,
                window_started_at,
                expires_at
            )

            VALUES (?,?,?,1,?,?)

            ON CONFLICT(action,scope,subject_hash)

            DO UPDATE SET

                attempts=CASE

                    WHEN expires_at<=excluded.window_started_at

                    THEN 1

                    ELSE attempts+1

                END,

                window_started_at=CASE

                    WHEN expires_at<=excluded.window_started_at

                    THEN excluded.window_started_at

                    ELSE window_started_at

                END,

                expires_at=CASE

                    WHEN expires_at<=excluded.window_started_at

                    THEN excluded.expires_at

                    ELSE expires_at

                END

        `).run(

            action,scope,hash,now,now+duration

        );

    }

    function reserve(action,account,ip){

        const policy=getPolicy(action);

        const accountHash=subjectHash(

            "account",

            normalizeAccount(account)

        );

        const ipHash=subjectHash(

            "ip",

            normalizeIp(ip)

        );

        return db.transaction(()=>{

            const now=db.prepare(

                "SELECT unixepoch() AS now"

            ).get().now;

            const a=read(

                action,"account",accountHash,now

            );

            const b=read(

                action,"ip",ipHash,now

            );

            if(b.attempts>=policy.ipMax){

                return {

                    allowed:false,

                    retryAfter:Math.max(

                        1,b.expires_at-now

                    )

                };

            }

            // Toute tentative atteint le compteur IP,
            // meme si le compte est deja bloque.

            increment(

                action,"ip",ipHash,

                now,policy.windowSeconds

            );

            if(a.attempts>=policy.accountMax){

                return {

                    allowed:false,

                    retryAfter:Math.max(

                        1,a.expires_at-now

                    )

                };

            }

            increment(

                action,"account",accountHash,

                now,policy.windowSeconds

            );

            return {

                allowed:true,

                retryAfter:0

            };

        }).immediate();

    }

    function cleanup(){

        return db.prepare(`

            DELETE FROM marketplace_abuse_counters

            WHERE expires_at<=unixepoch()

        `).run().changes;

    }

    return {

        reserve,

        cleanup

    };

}

module.exports={createAbuseProtection};