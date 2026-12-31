
"use strict";

const config = require("./legal-config");
const {migrateLegal} = require("./migrate-legal");
const {createLegalService} = require("./legal-service");

function installLegalRoutes(ctx) {

    const {app,db,auth,route} = ctx;

    migrateLegal(db);

    const service = createLegalService(db);

    app.get("/api/v3/legal/status",(req,res)=>{

        return res.json({
            version:config.version,
            publicationStatus:config.publicationStatus,
            productionReady:false
        });
    });

    app.get("/api/v3/legal/documents",(req,res)=>{

        return res.json(service.listDocuments());
    });

    app.get("/api/v3/legal/documents/:type",(req,res)=>{

        const document = service.getDocument(req.params.type);

        if (!document) {
            return res.status(404).json({
                error:"DOCUMENT_NOT_FOUND"
            });
        }

        return res.json(document);
    });

    app.get("/api/v3/legal/consents",auth,route((req,res)=>{

        return res.json(
            service.listConsents(req.user.id)
        );
    }));

    app.post("/api/v3/legal/consents",auth,route((req,res)=>{

        const result = service.accept(
            req.user.id,req.body
        );

        if (result.error) {
            return res.status(400).json(result);
        }

        return res.json(result);
    }));
}

module.exports = {installLegalRoutes};
