"use strict";

const {
    validateAddress
}=require("./delivery-validation");

module.exports=function createAddressService(db){

    function list(userId){

        return db.prepare(`
            SELECT * FROM marketplace_addresses
            WHERE user_id=?
            ORDER BY is_default DESC,id DESC
        `).all(userId);

    }

    function get(userId,id){

        return db.prepare(`
            SELECT * FROM marketplace_addresses
            WHERE id=? AND user_id=?
        `).get(id,userId);

    }

    function create(userId,data){

        const address=validateAddress(data);

        return db.transaction(()=>{

            const count=db.prepare(`
                SELECT COUNT(*) AS n
                FROM marketplace_addresses
                WHERE user_id=?
            `).get(userId).n;

            if(count>=20){

                const error=new Error("Limite de 20 adresses");
                error.status=400;
                throw error;

            }

            const primary=address.isDefault || count===0;

            if(primary){

                db.prepare(`
                    UPDATE marketplace_addresses
                    SET is_default=0
                    WHERE user_id=?
                `).run(userId);

            }

            const result=db.prepare(`
                INSERT INTO marketplace_addresses
                (
                    user_id,recipient,phone,country,
                    city,postal_code,address_line,
                    additional_info,is_default
                )
                VALUES (?,?,?,?,?,?,?,?,?)
            `).run(
                userId,
                address.recipient,
                address.phone,
                address.country,
                address.city,
                address.postalCode,
                address.addressLine,
                address.additionalInfo,
                primary?1:0
            );

            return get(userId,Number(result.lastInsertRowid));

        }).immediate();

    }

    function update(userId,id,data){

        const address=validateAddress(data);

        return db.transaction(()=>{

            const previous=get(userId,id);

            if(!previous) return null;

            const primary=
                address.isDefault || previous.is_default===1;

            if(primary){

                db.prepare(`
                    UPDATE marketplace_addresses
                    SET is_default=0
                    WHERE user_id=?
                `).run(userId);

            }

            db.prepare(`
                UPDATE marketplace_addresses
                SET recipient=?,phone=?,country=?,
                    city=?,postal_code=?,address_line=?,
                    additional_info=?,is_default=?
                WHERE id=? AND user_id=?
            `).run(
                address.recipient,
                address.phone,
                address.country,
                address.city,
                address.postalCode,
                address.addressLine,
                address.additionalInfo,
                primary?1:0,
                id,
                userId
            );

            return get(userId,id);

        }).immediate();

    }

    function setDefault(userId,id){

        return db.transaction(()=>{

            if(!get(userId,id)) return false;

            db.prepare(`
                UPDATE marketplace_addresses
                SET is_default=0
                WHERE user_id=?
            `).run(userId);

            db.prepare(`
                UPDATE marketplace_addresses
                SET is_default=1
                WHERE id=? AND user_id=?
            `).run(id,userId);

            return true;

        }).immediate();

    }

    function remove(userId,id){

        return db.transaction(()=>{

            const previous=get(userId,id);

            if(!previous) return false;

            db.prepare(`
                DELETE FROM marketplace_addresses
                WHERE id=? AND user_id=?
            `).run(id,userId);

            if(previous.is_default){

                db.prepare(`
                    UPDATE marketplace_addresses
                    SET is_default=1
                    WHERE id=(
                        SELECT id FROM marketplace_addresses
                        WHERE user_id=?
                        ORDER BY id DESC LIMIT 1
                    )
                `).run(userId);

            }

            return true;

        }).immediate();

    }

    return {
        list,get,create,update,setDefault,remove
    };

};