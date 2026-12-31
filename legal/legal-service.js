
"use strict";

const crypto = require("crypto");
const config = require("./legal-config");
const {documents} = require("./documents");

function createLegalService(db) {

    function getDocument(type) {

        if (!Object.hasOwn(documents,type)) {
            return null;
        }

        const document = documents[type];

        const hash = crypto
            .createHash("sha256")
            .update(JSON.stringify(document))
            .digest("hex");

        return {
            type,
            version:config.version,
            publicationStatus:config.publicationStatus,
            hash,
            ...document
        };
    }

    function listDocuments() {

        return Object.keys(documents).map(getDocument);
    }

    function listConsents(userId) {

        return db.prepare(`
            SELECT document_type,
                   document_version,
                   document_hash,
                   acceptance_type,
                   created_at
            FROM marketplace_legal_consents
            WHERE user_id=?
            ORDER BY id DESC
        `).all(userId);
    }

    function accept(userId,data) {

        if (!data ||
            typeof data.type!=="string" ||
            data.confirmed!==true) {

            return {error:"INVALID_ACCEPTANCE"};
        }

        const document = getDocument(data.type);

        if (!document) {
            return {error:"DOCUMENT_NOT_FOUND"};
        }

        if (data.version!==document.version ||
            data.hash!==document.hash) {

            return {error:"DOCUMENT_VERSION_CHANGED"};
        }

        const acceptanceType = data.type==="privacy"
            ? "acknowledged"
            : "accepted";

        return db.transaction(()=>{

            const user = db.prepare(`
                SELECT id FROM marketplace_users
                WHERE id=? AND status='active'
            `).get(userId);

            if (!user) {
                return {error:"ACCOUNT_NOT_ACTIVE"};
            }

            db.prepare(`
                INSERT INTO marketplace_legal_consents(
                    user_id,
                    document_type,
                    document_version,
                    document_hash,
                    acceptance_type
                ) VALUES (?,?,?,?,?)
                ON CONFLICT(
                    user_id,
                    document_type,
                    document_version,
                    document_hash
                ) DO NOTHING
            `).run(
                userId,
                document.type,
                document.version,
                document.hash,
                acceptanceType
            );

            return {
                ok:true,
                type:document.type,
                version:document.version,
                draft:true
            };

        }).immediate();
    }

    return {
        getDocument,
        listDocuments,
        listConsents,
        accept
    };
}

module.exports = {createLegalService};
