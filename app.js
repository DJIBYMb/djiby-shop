const express = require("express");
const Database = require("better-sqlite3");
const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const path = require("path");
const {registerUser} = require("./services/register-user");

const {validateSecrets}=require("./integration/validate-secrets");

validateSecrets();

const app=express();

const productionConfig=require("./production-config");




const marketplaceSecurity = require("./security/index");

marketplaceSecurity.installBeforeParsing(app);

const db = new Database(
    productionConfig.databaseFile,
    {fileMustExist:true}
);

db.pragma("foreign_keys = ON");
db.pragma("busy_timeout = 5000");
app.disable("x-powered-by");

// SUNUSHOP_STRIPE_INTEGRATION_34D2

// SUNUSHOP_STRIPE_SETTINGS_34D3

const sunushopStripeSettings =
    require("./payments/stripe-test-settings")
        .loadStripeTestSettings();

delete process.env.SUNUSHOP_STRIPE_TEST_TEMP;
delete process.env.SUNUSHOP_STRIPE_WEBHOOK_TEST_TEMP;

const sunushopStripeIntegration =
    require("./payments/stripe-test-integration")
        .prepareStripeIntegration(app, {

            ...sunushopStripeSettings,

            db,

            auth(req,res,next) {
                return auth(req,res,next);
            },

            approvedSeller(req,res,next) {

                return approvedSeller(req,res,() => {

                    const seller = db.prepare(`
                        SELECT id
                        FROM marketplace_sellers
                        WHERE user_id = ?
                          AND status = 'approved'
                    `).get(req.user.id);

                    if (!seller) {

                        return res.status(403).json({
                            error:"SELLER_ACCESS_DENIED"
                        });
                    }

                    req.seller = seller;

                    return next();
                });
            }
        });

app.use(express.json({
    limit:"32kb",
    strict:true,
    inflate:false
}));

marketplaceSecurity.installAfterParsing(app);

/* SUNUSHOP_PRODUCTION_REGISTRATION_GUARD */

if(productionConfig.production){

    app.use((req,res,next)=>{

        const method=req.method.toUpperCase();

        const pathname=req.path
            .toLowerCase()
            .replace(/\/+$/,"");

        const requiresEmail=
            method==="POST" &&
            [
                "/api/auth/register",
                "/api/auth/email/resend",
                "/api/auth/password/forgot"
            ].includes(pathname);

        const smtpEnabled=
            /^(true|1)$/i.test(
                process.env.MARKETPLACE_SMTP_ENABLED || ""
            );

        if(requiresEmail && !smtpEnabled){

            return res.status(503).json({
                error:"SUNUSHOP_EMAIL_TEMPORARILY_UNAVAILABLE",
                message:"Les inscriptions et services par e-mail sont temporairement indisponibles.",
                registrationEnabled:false
            });
        }

        next();
    });
}


if(productionConfig.production){

    app.use(
        require("./production-access-policy").middleware
    );
}
/* SUNUSHOP_FINAL_C2D */

app.use((req,res,next)=>{

    const method = req.method.toUpperCase();

    if (["GET","HEAD","OPTIONS"].includes(method)) {

        return next();
    }

    const pathname = req.path.toLowerCase();

    const financialOperation =
        /(?:^|\/)(?:withdrawals?|payouts?|refunds?)(?:\/|$)/
            .test(pathname);

    if (financialOperation) {

        return res.status(503).json({

            error:"FINANCIAL_OPERATION_PAUSED",

            message:"Retraits et remboursements temporairement suspendus.",

            withdrawalsEnabled:false,

            automaticRefundsEnabled:false
        });
    }

    return next();
});

app.use((req,res,next)=>{
    res.setHeader("X-Content-Type-Options","nosniff");
    res.setHeader("X-Frame-Options","DENY");
    res.setHeader("Referrer-Policy","no-referrer");
    // Politique CSP geree par le module Helmet.
    if(req.path.startsWith("/api/"))
        res.setHeader("Cache-Control","no-store");
    next();
});

const hashToken = token =>
    crypto.createHash("sha256").update(token).digest("hex");


let auth;
let admin;
function route(fn){
    return (req,res,next)=>{
        Promise.resolve().then(()=>fn(req,res,next)).catch(next);
    };
}

function sellerFor(userId){
    return db.prepare(`
        SELECT * FROM marketplace_sellers WHERE user_id=?
    `).get(userId);
}

function approvedSeller(req,res,next){
    const seller = sellerFor(req.user.id);

    if(!seller || seller.status !== "approved")
        return res.status(403).json({error:"Vendeur non valide"});

    req.seller = seller;
    next();
}

db.exec(`
    CREATE TABLE IF NOT EXISTS marketplace_orders (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL REFERENCES marketplace_users(id),
        currency TEXT NOT NULL,
        total INTEGER NOT NULL CHECK(total>0),
        status TEXT NOT NULL DEFAULT 'simulated',
        created_at INTEGER NOT NULL DEFAULT (unixepoch())
    );

    CREATE TABLE IF NOT EXISTS marketplace_order_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        order_id INTEGER NOT NULL REFERENCES marketplace_orders(id),
        product_id INTEGER NOT NULL REFERENCES marketplace_products(id),
        seller_id INTEGER NOT NULL REFERENCES marketplace_sellers(id),
        quantity INTEGER NOT NULL CHECK(quantity>0),
        unit_price INTEGER NOT NULL CHECK(unit_price>0),
        commission INTEGER NOT NULL CHECK(commission>=0),
        fulfillment TEXT NOT NULL DEFAULT 'pending'
    );

    CREATE TABLE IF NOT EXISTS marketplace_favorites (
        user_id INTEGER NOT NULL REFERENCES marketplace_users(id),
        product_id INTEGER NOT NULL REFERENCES marketplace_products(id),
        PRIMARY KEY(user_id,product_id)
    );

    CREATE TABLE IF NOT EXISTS marketplace_reviews (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL REFERENCES marketplace_users(id),
        product_id INTEGER NOT NULL REFERENCES marketplace_products(id),
        rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),
        comment TEXT,
        UNIQUE(user_id,product_id)
    );
`);

require("./database/migrate-v2")(db);

/* SUNUSHOP_AUTH_MIGRATION_BEFORE_COOKIE_41M6F2 */

require("./authentication/database/migrate-auth")(db);

/* SUNUSHOP_CLIENT_SESSION_41M6B */

app.use(
    require("./authentication/middleware/client-cookie-session")
        .createClientCookieSession(db,productionConfig.production)
);

const integration=require("./integration")
    .installIntegration(app,db,{mailer:require("./mail-production").selectProductionMailer()});

auth=integration.auth;
admin=integration.admin;

require("./finance").installFinance(app,db);

// SUNUSHOP_STATISTICS_29A
require("./statistics/statistics-routes")({app,db,auth,approvedSeller});


/* SUNUSHOP_MESSAGING_28B */
require("./messaging/migrate-messaging")(db);
require("./messaging/messaging-routes")({app,db,auth});

/* SUNUSHOP_MESSAGING_28D */
require("./messaging/migrate-images")(db);
require("./messaging/image-routes")({app,db,auth});

/* SUNUSHOP_MESSAGING_28G */
require("./messaging/moderation-routes")({app,db});



require("./legal/legal-routes").installLegalRoutes({app,db,auth,route});
require("./payments/payment-routes").installPaymentRoutes({app,db,auth,approvedSeller,route});
require("./claims/claim-routes").installClaimRoutes({app,db,auth,approvedSeller,route});
/* SUNUSHOP_CLAIMS_26C */
require("./claims/advanced-routes")
    .installAdvancedClaimRoutes({
        app,db,auth,approvedSeller,route
    });

require("./promotions/migrate-promotions")(db);
require("./promotions/catalog-routes")(app,db);

require("./promotions/promotion-routes")
    .installPromotionRoutes({
        app,db,auth,approvedSeller,route
    });

require("./delivery/checkout-protection").installCheckoutProtection(app,{enabled:true});

require("./delivery/delivery-routes").installDeliveryRoutes({
    app,db,auth,approvedSeller,route
});

/* SUNUSHOP_PICKUP_25I */
require("./pickup/pickup-routes").installPickupRoutes({
    app,db,auth,approvedSeller,route
});



require("./shops").installShopRoutes({
    app,db,auth,approvedSeller,route
});

app.use("/internal-disabled",(req,res)=>{
    res.status(410).json({
        error:"Ancienne route definitivement inaccessible"
    });
});

require("./routes/marketplace-v2")({
    app,db,auth,admin,approvedSeller,route
});

app.get("/api/me",auth,(req,res)=>{
    res.json({
        user:req.user,
        seller:sellerFor(req.user.id) || null
    });
});

app.post("/api/seller",auth,route((req,res)=>{
    const name = String(req.body.businessName || "").trim();
    const country = String(req.body.country || "").toUpperCase();

    if(!name || name.length>120 || !["SN","FR"].includes(country))
        return res.status(400).json({error:"Informations invalides"});

    if(sellerFor(req.user.id))
        return res.status(409).json({error:"Profil vendeur deja existant"});

    db.prepare(`
        INSERT INTO marketplace_sellers
        (user_id,business_name,country)
        VALUES (?,?,?)
    `).run(req.user.id,name,country);

    res.status(201).json({status:"pending"});
}));

app.post("/api/shops",auth,approvedSeller,route((req,res)=>{
    const name = String(req.body.name || "").trim();
    const description = String(req.body.description || "").trim();

    if(!name || name.length>120 || description.length>2000)
        return res.status(400).json({error:"Boutique invalide"});

    const slug = crypto.randomUUID();

    const result = db.prepare(`
        INSERT INTO marketplace_shops
        (seller_id,name,slug,description,status)
        VALUES (?,?,?,?,'active')
    `).run(req.seller.id,name,slug,description);

    res.status(201).json({id:Number(result.lastInsertRowid),slug});
}));

app.get("/api/seller/shops",auth,approvedSeller,(req,res)=>{
    res.json(db.prepare(`
        SELECT * FROM marketplace_shops WHERE seller_id=?
    `).all(req.seller.id));
});

app.post("/api/products",auth,approvedSeller,route((req,res)=>{
    const {shopId,price,stock,currency} = req.body;
    const name = String(req.body.name || "").trim();
    const description = String(req.body.description || "").trim();

    const shop = db.prepare(`
        SELECT id FROM marketplace_shops
        WHERE id=? AND seller_id=? AND status='active'
    `).get(shopId,req.seller.id);

    if(!shop)
        return res.status(403).json({error:"Boutique inaccessible"});

    if(!name || name.length>150 || description.length>4000 ||
       !Number.isSafeInteger(price) || price<1 || price>100000000 ||
       !Number.isSafeInteger(stock) || stock<0 || stock>100000 ||
       !["EUR","XOF"].includes(currency))
        return res.status(400).json({error:"Produit invalide"});

    const result = db.prepare(`
        INSERT INTO marketplace_products
        (shop_id,name,description,price,currency,stock,status)
        VALUES (?,?,?,?,?,?,'pending')
    `).run(shopId,name,description,price,currency,stock);

    res.status(201).json({id:Number(result.lastInsertRowid)});
}));

app.get("/api/seller/products",auth,approvedSeller,(req,res)=>{
    res.json(db.prepare(`
        SELECT p.* FROM marketplace_products p
        JOIN marketplace_shops s ON s.id=p.shop_id
        WHERE s.seller_id=?
    `).all(req.seller.id));
});

app.get("/api/products",(req,res)=>{
    res.json(db.prepare(`
        SELECT p.id,p.name,p.description,p.price,p.currency,p.stock,
        s.name AS shop_name
        FROM marketplace_products p
        JOIN marketplace_shops s ON s.id=p.shop_id
        JOIN marketplace_sellers v ON v.id=s.seller_id
        WHERE p.status='approved'
        AND s.status='active'
        AND v.status='approved'
        ORDER BY p.id DESC LIMIT 200
    `).all());
});

app.post("/api/orders",(req,res)=>res.status(410).json({error:"Utiliser le panier V2"}));
app.post("/api/legacy/orders",(req,res)=>res.status(410).json({error:"Route desactivee"}));
app.post("/api/legacy/orders",auth,route((req,res)=>{
    const productId = req.body.productId;
    const quantity = req.body.quantity;

    if(!Number.isSafeInteger(productId) ||
       !Number.isSafeInteger(quantity) ||
       quantity<1 || quantity>100)
        return res.status(400).json({error:"Quantite invalide"});

    const result = db.transaction(()=>{
        const product = db.prepare(`
            SELECT p.*,s.seller_id
            FROM marketplace_products p
            JOIN marketplace_shops s ON s.id=p.shop_id
            JOIN marketplace_sellers v ON v.id=s.seller_id
            WHERE p.id=? AND p.status='approved'
            AND s.status='active' AND v.status='approved'
        `).get(productId);

        if(!product || product.stock<quantity)
            return null;

        const total = product.price*quantity;
        const commission = Math.round(total*db.prepare("SELECT value FROM marketplace_settings WHERE key=?").get("commission_bps").value/10000);

        const order = db.prepare(`
            INSERT INTO marketplace_orders
            (user_id,currency,total)
            VALUES (?,?,?)
        `).run(req.user.id,product.currency,total);

        const id = Number(order.lastInsertRowid);

        db.prepare(`
            INSERT INTO marketplace_order_items
            (order_id,product_id,seller_id,quantity,unit_price,commission)
            VALUES (?,?,?,?,?,?)
        `).run(id,product.id,product.seller_id,quantity,product.price,commission);

        db.prepare(`
            UPDATE marketplace_products
            SET stock=stock-? WHERE id=?
        `).run(quantity,product.id);

        return {id,total,commission,currency:product.currency,simulated:true};
    })();

    if(!result)
        return res.status(409).json({error:"Produit indisponible"});

    res.status(201).json(result);
}));

app.get("/api/orders",auth,(req,res)=>{
    res.json(db.prepare(`
        SELECT * FROM marketplace_orders
        WHERE user_id=? ORDER BY id DESC
    `).all(req.user.id));
});

app.get("/api/seller/orders",auth,approvedSeller,(req,res)=>{
    res.json(db.prepare(`
        SELECT i.*,o.currency,o.created_at
        FROM marketplace_order_items i
        JOIN marketplace_orders o ON o.id=i.order_id
        WHERE i.seller_id=? ORDER BY i.id DESC
    `).all(req.seller.id));
});

app.get("/api/admin/sellers",admin,(req,res)=>{
    res.json(db.prepare(`
        SELECT * FROM marketplace_sellers ORDER BY id DESC
    `).all());
});

app.patch("/api/admin/sellers/:id",admin,route((req,res)=>{
    const status = req.body.status;

    if(!["approved","rejected","suspended"].includes(status))
        return res.status(400).json({error:"Statut invalide"});

    const result = db.prepare(`
        UPDATE marketplace_sellers SET status=? WHERE id=?
    `).run(status,req.params.id);

    res.json({updated:result.changes});
}));

app.get("/api/admin/products",admin,(req,res)=>{
    res.json(db.prepare(`
        SELECT * FROM marketplace_products ORDER BY id DESC
    `).all());
});

app.patch("/api/admin/products/:id",admin,route((req,res)=>{
    const status = req.body.status;

    if(!["approved","rejected","archived"].includes(status))
        return res.status(400).json({error:"Statut invalide"});

    const result = db.prepare(`
        UPDATE marketplace_products SET status=? WHERE id=?
    `).run(status,req.params.id);

    res.json({updated:result.changes});
}));

app.get("/api/health",(req,res)=>{
    const isProductionHealth =
        process.env.NODE_ENV === "production";

    res.json({
        status: "ok",
        environment: isProductionHealth
            ? "production"
            : "experimental",
        payments: isProductionHealth
            ? "disabled"
            : "simulated"
    });
});

/* SUNUSHOP_DIRECT_HOME_41M6C4A1 */

app.get("/",(req,res)=>{
    res.setHeader("Cache-Control","no-store");
    return res.redirect(302,"/client/");
});

app.use(express.static(path.join(__dirname,"frontend")));

app.use((error,req,res,next)=>{
    console.error(error.message);
    res.status(error.status===400?400:500)
        .json({error:"Erreur de traitement"});
});

require("./mail-automation").installMailAutomation(db);
/* SUNUSHOP_FINAL_34B */

if (sunushopStripeIntegration.enabled) {

    require("./payments/stripe-test-delivery-automation")
        .installDeliveryProtection(db);
}

/* SUNUSHOP_FINAL_C2D_ADMIN */

if (sunushopStripeIntegration.enabled) {

    require("./payments/stripe-test-admin-supervision")
        .installAdminSupervision(app,db);
}

sunushopStripeIntegration.mountRoutes();

app.listen(productionConfig.port,productionConfig.host,()=>{
    console.log("SUNUSHOP MARKETPLACE RC5");
    console.log("PORT : "+productionConfig.port);
    console.log("ENVIRONNEMENT : "+(productionConfig.production?"PRODUCTION":"LOCAL"));
    console.log("PAIEMENTS REELS : DESACTIVES");
});
/* SUNUSHOP_PROMOTIONS_27B */

/* SUNUSHOP_PROMOTIONS_27F2 */
