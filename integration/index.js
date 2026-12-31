"use strict";

const {
    validateSecrets
}=require("./validate-secrets");

const {
    migrateIntegration
}=require("./migrate-integration");

const {
    createCommercialUser
}=require("./commercial-user");

const {
    createCommercialAdmin
}=require("./commercial-admin");

const {
    disableLegacyAuth
}=require("./disable-legacy-auth");

const {
    createAuthRouter
}=require(
    "../authentication/routes/auth-routes"
);

const {
    createAdminRouter
}=require(
    "../authentication/routes/admin-routes"
);

const {
    createTestMailer
}=require(
    "../authentication/mail/mail-service"
);

function installIntegration(app,db,options={}){

    validateSecrets();

    migrateIntegration(db);

    const mailer=options.mailer || createTestMailer();

    disableLegacyAuth(app);

    app.use(
        "/api/auth",
        createAuthRouter(db,mailer)
    );

    app.use(
        "/api/admin-auth",
        createAdminRouter(db)
    );

    return Object.freeze({

        auth:createCommercialUser(db),

        admin:createCommercialAdmin(db)

    });

}

module.exports={installIntegration};