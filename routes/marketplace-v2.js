const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const multer = require("multer");
const {createFinancialHold}=require("../finance/financial-hold");

module.exports = function installV2(ctx) {

    const {app,db,auth,admin,approvedSeller,route} = ctx;
    const financialHold=createFinancialHold(db);
    const promotionCatalog=require("../promotions/catalog-service")(db);

    const uploadDir = require("../production-config").uploadDirectory;

    fs.mkdirSync(uploadDir,{recursive:true});

    const upload = multer({
        storage:multer.memoryStorage(),
        limits:{
            fileSize:5*1024*1024,
            files:5,
            fields:0,
            parts:5
        }
    });

    function fail(res,status,error){
        return res.status(status).json({error});
    }

    function notify(userId,message){
        db.prepare(`
            INSERT INTO marketplace_notifications(user_id,message)
            VALUES (?,?)
        `).run(userId,message);
    }

    function audit(userId,action,type,id){
        db.prepare(`
            INSERT INTO marketplace_audit_logs
            (user_id,action,target_type,target_id)
            VALUES (?,?,?,?)
        `).run(userId,action,type,id);
    }

    function ownedProduct(id,sellerId){
        return db.prepare(`
            SELECT p.* FROM marketplace_products p
            JOIN marketplace_shops s ON s.id=p.shop_id
            WHERE p.id=? AND s.seller_id=?
        `).get(id,sellerId);
    }

    function publicProduct(id){
        return db.prepare(`
            SELECT p.*,s.seller_id,s.name AS shop_name
            FROM marketplace_products p
            JOIN marketplace_shops s ON s.id=p.shop_id
            JOIN marketplace_sellers v ON v.id=s.seller_id
            WHERE p.id=? AND p.status='approved'
            AND s.status='active' AND v.status='approved'
        `).get(id);
    }

    function commissionRate(){
        return db.prepare(`
            SELECT value FROM marketplace_settings
            WHERE key='commission_bps'
        `).get().value;
    }

    function imageType(buffer){

        if(buffer.length<12) return null;

        if(buffer[0]===255 &&
           buffer[1]===216 &&
           buffer[2]===255 &&
           buffer[buffer.length-2]===255 &&
           buffer[buffer.length-1]===217)
            return "jpg";

        if(buffer.subarray(0,8).equals(
            Buffer.from([137,80,78,71,13,10,26,10])
        ))
            return "png";

        if(buffer.toString("ascii",0,4)==="RIFF" &&
           buffer.toString("ascii",8,12)==="WEBP")
            return "webp";

        return null;
    }

    app.get("/api/v2/search",(req,res)=>{

        const q=String(req.query.q||"").slice(0,100);
        const category=String(req.query.category||"").slice(0,80);

        const rows=db.prepare(`
            SELECT p.id,p.shop_id,p.name,p.description,p.category,
                   p.price,p.currency,p.stock,s.name AS shop_name
            FROM marketplace_products p
            JOIN marketplace_shops s ON s.id=p.shop_id
            JOIN marketplace_sellers v ON v.id=s.seller_id
            WHERE p.status='approved'
            AND s.status='active' AND v.status='approved'
            AND (instr(lower(p.name),lower(?))>0
                 OR instr(lower(COALESCE(p.description,'')),lower(?))>0
                 OR instr(lower(s.name),lower(?))>0
                 OR ?='')
            AND (?='' OR p.category=?)
            ORDER BY p.id DESC LIMIT 200
        `).all(q,q,q,q,category,category);
        res.json(promotionCatalog.offers(rows));

    });

    app.patch("/api/v2/products/:id",
        auth,approvedSeller,route((req,res)=>{

        const product=ownedProduct(req.params.id,req.seller.id);

        if(!product || product.status==="archived")
            return fail(res,404,"Produit inaccessible");

        const name=String(req.body.name??product.name).trim();
        const description=String(
            req.body.description??product.description??""
        ).trim();

        const category=String(
            req.body.category??product.category??""
        ).trim();

        const price=req.body.price??product.price;
        const stock=req.body.stock??product.stock;

        if(!name || name.length>150 ||
           description.length>4000 || category.length>80 ||
           !Number.isSafeInteger(price) || price<1 ||
           price>100000000 ||
           !Number.isSafeInteger(stock) || stock<0 ||
           stock>100000)
            return fail(res,400,"Informations invalides");

        db.transaction(()=>{

            db.prepare(`
                UPDATE marketplace_products
                SET name=?,description=?,category=?,
                    price=?,stock=?,status='pending',
                    updated_at=unixepoch()
                WHERE id=?
            `).run(name,description,category,price,stock,product.id);

            audit(req.user.id,"PRODUCT_UPDATED","product",product.id);

        })();

        res.json({ok:true,status:"pending"});

    }));

    app.delete("/api/v2/products/:id",
        auth,approvedSeller,route((req,res)=>{

        const product=ownedProduct(req.params.id,req.seller.id);

        if(!product)
            return fail(res,404,"Produit inaccessible");

        db.transaction(()=>{

            db.prepare(`
                UPDATE marketplace_products
                SET status='archived',updated_at=unixepoch()
                WHERE id=?
            `).run(product.id);

            audit(req.user.id,"PRODUCT_ARCHIVED","product",product.id);

        })();

        res.json({ok:true});

    }));

    app.post("/api/v2/products/:id/images",
        auth,approvedSeller,

        (req,res,next)=>{

            const product=ownedProduct(req.params.id,req.seller.id);

            if(!product || product.status==="archived")
                return fail(res,404,"Produit inaccessible");

            next();

        },

        upload.array("images",5),

        async (req,res,next)=>{

            const {sanitizeImage} =
                require("../security/secure-images");

            const {recordSecurityEvent} =
                require("../security/security-events");

            try {

                for(const file of req.files||[]){

                    const result=await sanitizeImage(file.buffer);

                    file.buffer=result.buffer;
                    file.size=result.buffer.length;
                    file.mimetype=result.mime;

                }

                next();

            } catch(error){

                recordSecurityEvent("INVALID_IMAGE",req);

                if(error.code==="IMAGE_BUSY"){

                    return res.status(503).json({
                        error:"Moteur image occupe. Reessayez."
                    });

                }

                return res.status(400).json({
                    error:"Image invalide ou non autorisee"
                });

            }

        },

        route((req,res)=>{

            const product=ownedProduct(req.params.id,req.seller.id);

            if(!product || product.status==="archived")
                return fail(res,404,"Produit inaccessible");

            const files=req.files||[];

            if(!files.length)
                return fail(res,400,"Aucune image");

            const count=db.prepare(`
                SELECT COUNT(*) AS n
                FROM marketplace_product_images
                WHERE product_id=?
            `).get(product.id).n;

            if(count+files.length>5)
                return fail(res,400,"Maximum 5 images par produit");

            const types=files.map(f=>imageType(f.buffer));

            if(types.some(t=>!t))
                return fail(res,400,"Format image invalide");

            const created=[];

            try {

                db.transaction(()=>{

                    files.forEach((file,index)=>{

                        const filename=crypto.randomUUID()+"."+types[index];

                        fs.writeFileSync(
                            path.join(uploadDir,filename),
                            file.buffer,
                            {flag:"wx"}
                        );

                        created.push(filename);

                        db.prepare(`
                            INSERT INTO marketplace_product_images
                            (product_id,filename)
                            VALUES (?,?)
                        `).run(product.id,filename);

                    });

                    db.prepare(`
                        UPDATE marketplace_products
                        SET status='pending'
                        WHERE id=?
                    `).run(product.id);

                })();

            } catch(error){

                for(const filename of created){
                    try{
                        fs.unlinkSync(path.join(uploadDir,filename));
                    }catch{}
                }

                throw error;
            }

            res.status(201).json({
                count:created.length,
                status:"pending"
            });

        })
    );

    app.get("/api/v2/products/:id/images",(req,res)=>{

        if(!publicProduct(req.params.id))
            return fail(res,404,"Produit inaccessible");

        const images=db.prepare(`
            SELECT id FROM marketplace_product_images
            WHERE product_id=?
        `).all(req.params.id);

        res.json(images.map(i=>({
            id:i.id,
            url:"/api/v2/images/"+i.id
        })));

    });

    app.get("/api/v2/images/:id",(req,res)=>{

        const image=db.prepare(`
            SELECT * FROM marketplace_product_images
            WHERE id=?
        `).get(req.params.id);

        if(!image || !publicProduct(image.product_id))
            return fail(res,404,"Image inaccessible");

        if(!/^[a-f0-9-]{36}\.(jpg|png|webp)$/.test(image.filename))
            return fail(res,404,"Image invalide");

        res.sendFile(path.join(uploadDir,image.filename));

    });

    app.put("/api/v2/favorites/:id",auth,route((req,res)=>{

        if(!publicProduct(req.params.id))
            return fail(res,404,"Produit inaccessible");

        db.prepare(`
            INSERT OR IGNORE INTO marketplace_favorites
            VALUES (?,?)
        `).run(req.user.id,req.params.id);

        res.json({ok:true});

    }));

    app.delete("/api/v2/favorites/:id",auth,(req,res)=>{

        db.prepare(`
            DELETE FROM marketplace_favorites
            WHERE user_id=? AND product_id=?
        `).run(req.user.id,req.params.id);

        res.json({ok:true});

    });

    app.get("/api/v2/favorites",auth,(req,res)=>{

        const rows=db.prepare(`
            SELECT product_id FROM marketplace_favorites
            WHERE user_id=?
        `).all(req.user.id);

        res.json(promotionCatalog.offers(
            rows.map(r=>publicProduct(r.product_id)).filter(Boolean)
        ));

    });

    app.post("/api/v2/products/:id/reviews",auth,route((req,res)=>{

        const product=publicProduct(req.params.id);
        const rating=req.body.rating;
        const comment=String(req.body.comment||"").trim();

        if(!product)
            return fail(res,404,"Produit inaccessible");

        if(!Number.isInteger(rating) ||
           rating<1 || rating>5 || comment.length>1000)
            return fail(res,400,"Avis invalide");

        const purchased=db.prepare(`
            SELECT i.id FROM marketplace_order_items i
            JOIN marketplace_orders o ON o.id=i.order_id
            WHERE o.user_id=? AND i.product_id=?
            AND i.fulfillment='delivered'
        `).get(req.user.id,product.id);

        if(!purchased)
            return fail(res,403,"Achat livre requis");

        db.prepare(`
            INSERT INTO marketplace_reviews
            (user_id,product_id,rating,comment)
            VALUES (?,?,?,?)
            ON CONFLICT(user_id,product_id)
            DO UPDATE SET rating=excluded.rating,
                          comment=excluded.comment
        `).run(req.user.id,product.id,rating,comment);

        res.json({ok:true});

    }));

    app.get("/api/v2/products/:id/reviews",(req,res)=>{

        if(!publicProduct(req.params.id))
            return fail(res,404,"Produit inaccessible");

        res.json(db.prepare(`
            SELECT r.rating,r.comment,u.first_name
            FROM marketplace_reviews r
            JOIN marketplace_users u ON u.id=r.user_id
            WHERE r.product_id=?
            ORDER BY r.id DESC LIMIT 100
        `).all(req.params.id));

    });

    app.put("/api/v2/cart/:id",auth,route((req,res)=>{

        const product=publicProduct(req.params.id);
        const quantity=req.body.quantity;

        if(!product)
            return fail(res,404,"Produit inaccessible");

        if(!Number.isInteger(quantity) ||
           quantity<1 || quantity>100 || quantity>product.stock)
            return fail(res,400,"Quantite invalide");

        const count=db.prepare(`
            SELECT COUNT(*) AS n FROM marketplace_cart
            WHERE user_id=?
        `).get(req.user.id).n;

        const existing=db.prepare(`
            SELECT 1 FROM marketplace_cart
            WHERE user_id=? AND product_id=?
        `).get(req.user.id,product.id);

        if(count>=50 && !existing)
            return fail(res,400,"Panier limite a 50 articles");

        db.prepare(`
            INSERT INTO marketplace_cart VALUES (?,?,?)
            ON CONFLICT(user_id,product_id)
            DO UPDATE SET quantity=excluded.quantity
        `).run(req.user.id,product.id,quantity);

        res.json({ok:true});

    }));

    app.get("/api/v2/cart",auth,(req,res)=>{

        const rows=db.prepare(`
            SELECT * FROM marketplace_cart WHERE user_id=?
        `).all(req.user.id);

        res.json(rows.map(row=>({
            productId:row.product_id,
            quantity:row.quantity,
            product:publicProduct(row.product_id)||null
        })));

    });

    app.delete("/api/v2/cart/:id",auth,(req,res)=>{

        db.prepare(`
            DELETE FROM marketplace_cart
            WHERE user_id=? AND product_id=?
        `).run(req.user.id,req.params.id);

        res.json({ok:true});

    });

    app.post("/api/v2/checkout",auth,route((req,res)=>{

        const key=req.headers["idempotency-key"];

        if(typeof key!=="string" ||
           !/^[a-zA-Z0-9-]{16,80}$/.test(key))
            return fail(res,400,"Cle de commande requise");

        const result=db.transaction(()=>{

            const previous=db.prepare(`
                SELECT response_json
                FROM marketplace_checkout_keys
                WHERE user_id=? AND request_key=?
            `).get(req.user.id,key);

            if(previous)
                return JSON.parse(previous.response_json);

            const rows=db.prepare(`
                SELECT * FROM marketplace_cart WHERE user_id=?
            `).all(req.user.id);

            if(!rows.length) return null;

            const groups=new Map();

            for(const row of rows){

                const product=publicProduct(row.product_id);

                if(!product || product.stock<row.quantity)
                    return null;

                if(!groups.has(product.currency))
                    groups.set(product.currency,[]);

                groups.get(product.currency).push({
                    product,quantity:row.quantity
                });
            }

            const rate=commissionRate();

            if(!Number.isSafeInteger(rate) ||
               rate<0 || rate>3000){

                throw new Error("Commission interne invalide");

            }
            const orders=[];

            for(const [currency,items] of groups){

                const total=items.reduce(
                    (sum,i)=>sum+i.product.price*i.quantity,0
                );

                const order=db.prepare(`
                    INSERT INTO marketplace_orders
                    (user_id,currency,total)
                    VALUES (?,?,?)
                `).run(req.user.id,currency,total);

                const orderId=Number(order.lastInsertRowid);

                for(const item of items){

                    const p=item.product;
                    const subtotal=p.price*item.quantity;
                    const commission=Math.round(subtotal*rate/10000);

                    if(!Number.isSafeInteger(subtotal) ||
                       !Number.isSafeInteger(commission) ||
                       subtotal<1 ||
                       commission<0 ||
                       commission>subtotal){

                        throw new Error("Calcul financier invalide");

                    }

                    db.prepare(`
                        INSERT INTO marketplace_order_items
                        (order_id,product_id,seller_id,quantity,
                         unit_price,commission)
                        VALUES (?,?,?,?,?,?)
                    `).run(
                        orderId,p.id,p.seller_id,item.quantity,
                        p.price,commission
                    );

                    const updated=db.prepare(`
                        UPDATE marketplace_products
                        SET stock=stock-?
                        WHERE id=? AND stock>=?
                    `).run(item.quantity,p.id,item.quantity);

                    if(updated.changes!==1)
                        throw new Error("Stock insuffisant");

                    const seller=db.prepare(`
                        SELECT user_id FROM marketplace_sellers
                        WHERE id=?
                    `).get(p.seller_id);

                    notify(seller.user_id,"Nouvelle commande "+orderId);

                }

                orders.push({id:orderId,currency,total});

            }

            db.prepare(`
                DELETE FROM marketplace_cart WHERE user_id=?
            `).run(req.user.id);

            const response={orders,simulated:true};

            db.prepare(`
                INSERT INTO marketplace_checkout_keys
                VALUES (?,?,?)
            `).run(req.user.id,key,JSON.stringify(response));

            notify(req.user.id,"Commande simulee enregistree");

            return response;

        }).immediate();

        if(!result)
            return fail(res,409,"Panier vide ou produit indisponible");

        res.status(201).json(result);

    }));

    app.patch("/api/v2/seller/items/:id/shipping",
        auth,approvedSeller,route((req,res)=>{

        const item=db.prepare(`
            SELECT i.*,o.user_id
            FROM marketplace_order_items i
            JOIN marketplace_orders o ON o.id=i.order_id
            WHERE i.id=? AND i.seller_id=?
        `).get(req.params.id,req.seller.id);

        if(!item)
            return fail(res,404,"Commande inaccessible");

        const linkedShipment=db.prepare(`
            SELECT shipment_id
            FROM marketplace_shipment_items
            WHERE order_item_id=?
        `).get(item.id);

        if(linkedShipment){

            return fail(
                res,409,
                "Utiliser le suivi de colis V3"
            );

        }

        const next=req.body.status;
        const tracking=String(req.body.trackingNumber||"").trim();

        const transitions={
            pending:"preparing",
            preparing:"shipped"
        };

        if(transitions[item.fulfillment]!==next ||
           tracking.length>100)
            return fail(res,400,"Transition invalide");

        if(next==="shipped" && !tracking)
            return fail(res,400,"Numero de suivi requis");

        db.transaction(()=>{

            db.prepare(`
                UPDATE marketplace_order_items
                SET fulfillment=?,tracking_number=?
                WHERE id=?
            `).run(next,tracking||null,item.id);

            notify(item.user_id,"Commande "+item.order_id+" : "+next);

        })();

        res.json({ok:true});

    }));

    app.post("/api/v2/items/:id/confirm-delivery",
        auth,route((req,res)=>{

        const item=db.prepare(`
            SELECT i.*,o.user_id
            FROM marketplace_order_items i
            JOIN marketplace_orders o ON o.id=i.order_id
            WHERE i.id=? AND o.user_id=?
        `).get(req.params.id,req.user.id);

        if(!item)
            return fail(res,404,"Commande inaccessible");

        const linkedShipment=db.prepare(`
            SELECT shipment_id
            FROM marketplace_shipment_items
            WHERE order_item_id=?
        `).get(item.id);

        if(linkedShipment){

            return fail(
                res,409,
                "Utiliser le suivi de colis V3"
            );

        }

        if(item.fulfillment!=="shipped")
            return fail(res,409,"Commande non expediee");

        db.transaction(()=>{

            db.prepare(`
                UPDATE marketplace_order_items
                SET fulfillment='delivered'
                WHERE id=?
            `).run(item.id);

            const seller=db.prepare(`
                SELECT user_id FROM marketplace_sellers WHERE id=?
            `).get(item.seller_id);

            notify(seller.user_id,"Livraison confirmee");

        })();

        res.json({ok:true});

    }));

    /* SUNUSHOP_REVIEW_PREFILL_G9 */ app.get("/api/v2/orders",auth,(req,res)=>{

        res.json(db.prepare(`
            SELECT i.*,o.currency,o.created_at,p.name,
                   r.rating AS review_rating,
                   r.comment AS review_comment
            FROM marketplace_order_items i
            JOIN marketplace_orders o ON o.id=i.order_id
            JOIN marketplace_products p ON p.id=i.product_id
            LEFT JOIN marketplace_reviews r
                ON r.user_id=o.user_id
                AND r.product_id=i.product_id
            WHERE o.user_id=?
            ORDER BY i.id DESC
        `).all(req.user.id));

    });

    function balance(sellerId,currency){
        return financialHold.balance(sellerId,currency);
    }

    app.get("/api/v2/seller/dashboard",
        auth,approvedSeller,(req,res)=>{

        const sellerId=req.seller.id;

        const sales=db.prepare(`
            SELECT o.currency,
                   COUNT(*) AS items,
                   SUM(i.quantity*i.unit_price) AS gross,
                   SUM(i.commission) AS commission
            FROM marketplace_order_items i
            JOIN marketplace_orders o ON o.id=i.order_id
            WHERE i.seller_id=?
            GROUP BY o.currency
        `).all(sellerId);

        res.json({
            sales,
            balances:["EUR","XOF"].map(c=>balance(sellerId,c)),
            simulated:true
        });

    });

    app.post("/api/v2/seller/withdrawals",
        auth,approvedSeller,route((req,res)=>{

        const {amount,currency}=req.body;

        if(!Number.isSafeInteger(amount) || amount<1 ||
           !["EUR","XOF"].includes(currency))
            return fail(res,400,"Montant invalide");

        const result=db.transaction(()=>{

            const wallet=balance(req.seller.id,currency);

            if(amount>wallet.available)
                return null;

            const row=db.prepare(`
                INSERT INTO marketplace_withdrawals
                (seller_id,amount,currency)
                VALUES (?,?,?)
            `).run(req.seller.id,amount,currency);

            return Number(row.lastInsertRowid);

        }).immediate();

        if(!result)
            return fail(res,409,"Solde insuffisant");

        res.status(201).json({
            id:result,status:"pending",simulated:true
        });

    }));

    app.get("/api/v2/seller/withdrawals",
        auth,approvedSeller,(req,res)=>{

        res.json(db.prepare(`
            SELECT * FROM marketplace_withdrawals
            WHERE seller_id=? ORDER BY id DESC
        `).all(req.seller.id));

    });

    app.get("/api/v2/notifications",auth,(req,res)=>{

        res.json(db.prepare(`
            SELECT * FROM marketplace_notifications
            WHERE user_id=? ORDER BY id DESC LIMIT 100
        `).all(req.user.id));

    });

    app.patch("/api/v2/notifications/:id",auth,(req,res)=>{

        const result=db.prepare(`
            UPDATE marketplace_notifications SET is_read=1
            WHERE id=? AND user_id=?
        `).run(req.params.id,req.user.id);

        if(!result.changes)
            return fail(res,404,"Notification inaccessible");

        res.json({ok:true});

    });

    app.get("/api/v2/admin/commission",admin,(req,res)=>{

        res.json({basisPoints:commissionRate()});

    });

    app.patch("/api/v2/admin/commission",admin,route((req,res)=>{

        const value=req.body.basisPoints;

        if(!Number.isInteger(value) || value<0 || value>3000)
            return fail(res,400,"Commission invalide");

        db.transaction(()=>{

            db.prepare(`
                UPDATE marketplace_settings SET value=?
                WHERE key='commission_bps'
            `).run(value);

            audit(null,"COMMISSION_UPDATED","settings",null);

        })();

        res.json({basisPoints:value});

    }));

    app.get("/api/v2/admin/users",admin,(req,res)=>{

        res.json(db.prepare(`
            SELECT id,first_name,last_name,email,status,created_at
            FROM marketplace_users ORDER BY id DESC LIMIT 500
        `).all());

    });

    app.patch("/api/v2/admin/users/:id",
        admin,route((req,res)=>{

        const status=req.body.status;

        if(!["active","suspended"].includes(status))
            return fail(res,400,"Statut invalide");

        const result=db.transaction(()=>{

            const targetAdmin=db.prepare(`
    SELECT user_id
    FROM marketplace_admin_accounts
    WHERE user_id=?
`).get(req.params.id);

if(targetAdmin){
    return -1;
}

const updated=db.prepare(`
    UPDATE marketplace_users SET status=?
                WHERE id=?
            `).run(status,req.params.id);

            if(updated.changes && status==="suspended"){

    db.prepare(`
        UPDATE marketplace_auth_tokens
        SET used_at=unixepoch()
        WHERE user_id=?
        AND used_at IS NULL
    `).run(req.params.id);

    db.prepare(`
        DELETE FROM marketplace_user_2fa
        WHERE user_id=?
        AND enabled=0
    `).run(req.params.id);

                db.prepare(`
                    DELETE FROM marketplace_sessions WHERE user_id=?
                `).run(req.params.id);

                db.prepare(`
                    UPDATE marketplace_sellers SET status='suspended'
                    WHERE user_id=?
                `).run(req.params.id);

            }

            return updated.changes;

        }).immediate();

        if(result===-1){
    return fail(
        res,
        403,
        "Compte administratif protege"
    );
}

res.json({updated:result});

    }));

    app.get("/api/v2/admin/withdrawals",admin,(req,res)=>{

        res.json(db.prepare(`
            SELECT * FROM marketplace_withdrawals
            ORDER BY id DESC LIMIT 500
        `).all());

    });

    app.patch("/api/v2/admin/withdrawals/:id",
        require("../authentication/middleware/require-admin")
            .createRequireAdmin(db)("admins.manage"),
        require("../authentication/middleware/require-recent-mfa")
            .createRequireRecentMfa(db),
        route((req,res)=>{

        const actorId=req.marketplaceAdmin?.userId;

        if(!Number.isSafeInteger(actorId) || actorId<1){
            return fail(res,403,"Identite administrative invalide");
        }

        const status=req.body.status;

        if(!["approved","rejected"].includes(status))
            return fail(res,400,"Statut invalide");

        const result=db.transaction(()=>{

            const row=db.prepare(`
                SELECT w.*,s.user_id
                FROM marketplace_withdrawals w
                JOIN marketplace_sellers s ON s.id=w.seller_id
                WHERE w.id=? AND w.status='pending'
            `).get(req.params.id);

            if(!row) return false;

            // SUNUSHOP_CLAIMS_26B
            if(status==="approved"){

                const eligible=db.prepare(`
                    SELECT s.id
                    FROM marketplace_sellers s
                    JOIN marketplace_users u ON u.id=s.user_id
                    WHERE s.id=?
                    AND s.status='approved'
                    AND u.status='active'
                `).get(row.seller_id);

                if(!eligible) return "seller_inactive";

                const wallet=balance(
                    row.seller_id,
                    row.currency
                );

                if(wallet.reserved>wallet.revenue){
                    return "blocked_by_claim";
                }
            }

            db.prepare(`
                UPDATE marketplace_withdrawals SET status=?
                WHERE id=?
            `).run(status,row.id);

            notify(row.user_id,"Retrait simule : "+status);

            audit(actorId,"WITHDRAWAL_"+status.toUpperCase(),
                  "withdrawal",row.id);

            return true;

        }).immediate();

        if(result==="seller_inactive"){
            return fail(res,409,"Vendeur non actif");
        }

        if(result==="blocked_by_claim"){
                return fail(
                    res,409,
                    "Retrait bloque : solde disponible insuffisant ou litige en cours"
                );
            }

            if(!result)
                return fail(res,409,"Demande deja traitee ou inexistante");

        res.json({ok:true,simulated:true});

    }));

    app.get("/api/v2/admin/dashboard",admin,(req,res)=>{

        const tables=[
            "users","sellers","shops","products",
            "orders","withdrawals","reviews"
        ];

        const stats={};

        for(const table of tables){
            stats[table]=db.prepare(
                "SELECT COUNT(*) AS n FROM marketplace_"+table
            ).get().n;
        }

        res.json({stats,simulated:true});

    });

    app.get("/api/v2/admin/audit",admin,(req,res)=>{

        res.json(db.prepare(`
            SELECT * FROM marketplace_audit_logs
            ORDER BY id DESC LIMIT 200
        `).all());

    });

};
/* SUNUSHOP_CLAIMS_26B */

/* SUNUSHOP_FINANCE_26IB */

/* SUNUSHOP_MFA_26IE3 */

/* SUNUSHOP_PROMOTIONS_27F2 */
