"use strict";

function createShopService(db){

    function ownedShop(id,sellerId){

        return db.prepare(`
            SELECT s.*
            FROM marketplace_shops s
            JOIN marketplace_sellers v
                ON v.id=s.seller_id
            JOIN marketplace_users u
                ON u.id=v.user_id
            WHERE s.id=?
            AND s.seller_id=?
            AND s.status='active'
            AND v.status='approved'
            AND u.status='active'
        `).get(id,sellerId);

    }

    function ownedProduct(id,sellerId){

        return db.prepare(`
            SELECT p.*
            FROM marketplace_products p
            JOIN marketplace_shops s
                ON s.id=p.shop_id
            JOIN marketplace_sellers v
                ON v.id=s.seller_id
            JOIN marketplace_users u
                ON u.id=v.user_id
            WHERE p.id=?
            AND s.seller_id=?
            AND s.status='active'
            AND v.status='approved'
            AND u.status='active'
        `).get(id,sellerId);

    }

    function audit(userId,action,type,id){

        db.prepare(`
            INSERT INTO marketplace_audit_logs
            (user_id,action,target_type,target_id)
            VALUES (?,?,?,?)
        `).run(userId,action,type,id);

    }

    function updateShop(id,sellerId,userId,data){

        return db.transaction(()=>{

            const shop=ownedShop(id,sellerId);

            if(!shop) return null;

            if(
                (data.name!==undefined &&
                    typeof data.name!=="string") ||
                (data.description!==undefined &&
                    typeof data.description!=="string")
            ){

                return {invalid:true};

            }

            const name=(
                data.name ?? shop.name
            ).trim();

            const description=(
                data.description ??
                shop.description ?? ""
            ).trim();

            if(!name ||
               name.length>120 ||
               description.length>2000){

                return {invalid:true};

            }

            db.prepare(`
                UPDATE marketplace_shops
                SET name=?,description=?
                WHERE id=? AND seller_id=?
            `).run(name,description,id,sellerId);

            audit(userId,"SHOP_UPDATED","shop",id);

            return ownedShop(id,sellerId);

        }).immediate();

    }

    function setShopImage(id,sellerId,userId,kind,filename){

        const column=kind==="logo"
            ? "logo_url"
            : kind==="banner"
                ? "banner_url"
                : null;

        if(!column) throw new Error("Type invalide");

        return db.transaction(()=>{

            const shop=ownedShop(id,sellerId);

            if(!shop) return null;

            db.prepare(`
                UPDATE marketplace_shops
                SET ${column}=?
                WHERE id=? AND seller_id=?
            `).run(filename,id,sellerId);

            audit(
                userId,
                "SHOP_IMAGE_UPDATED",
                "shop",
                id
            );

            return {
                previous:shop[column],
                filename
            };

        }).immediate();

    }

    function listImages(productId){

        return db.prepare(`
            SELECT id,product_id,created_at
            FROM marketplace_product_images
            WHERE product_id=?
            ORDER BY id
        `).all(productId);

    }

    function getImage(id){

        return db.prepare(`
            SELECT *
            FROM marketplace_product_images
            WHERE id=?
        `).get(id);

    }

    function removeImage(
        productId,imageId,sellerId,userId
    ){

        return db.transaction(()=>{

            const product=ownedProduct(
                productId,sellerId
            );

            if(!product ||
               product.status==="archived"){

                return null;

            }

            const image=db.prepare(`
                SELECT *
                FROM marketplace_product_images
                WHERE id=? AND product_id=?
            `).get(imageId,productId);

            if(!image) return null;

            db.prepare(`
                DELETE FROM marketplace_product_images
                WHERE id=? AND product_id=?
            `).run(imageId,productId);

            db.prepare(`
                UPDATE marketplace_products
                SET status='pending',
                    updated_at=unixepoch()
                WHERE id=?
            `).run(productId);

            audit(
                userId,
                "PRODUCT_IMAGE_REMOVED",
                "product",
                productId
            );

            return image;

        }).immediate();

    }

    return Object.freeze({
        ownedShop,
        ownedProduct,
        updateShop,
        setShopImage,
        listImages,
        getImage,
        removeImage
    });

}

module.exports={createShopService};