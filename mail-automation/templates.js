"use strict";

function escapeHtml(value) {

    return String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function buildTemplate(type, user, referenceId) {

    const id = Number(referenceId);

    if (!Number.isSafeInteger(id) || id < 1) {
        throw new Error("INVALID_REFERENCE");
    }

    const definitions = {

        welcome: [
            "Bienvenue sur SunuShop",
            "Votre adresse email est verifiee. Votre compte est pret."
        ],

        seller_approved: [
            "Votre compte vendeur est approuve",
            "Vous pouvez maintenant gerer votre boutique et vos produits."
        ],

        order_created: [
            "Confirmation de commande",
            `Votre commande numero ${id} a ete enregistree.`
        ],

        seller_order: [
            "Nouvelle commande dans votre boutique",
            `Une nouvelle commande numero ${id} contient vos produits.`
        ],

        shipment_shipped: [
            "Votre commande est expediee",
            `Votre expedition numero ${id} est en cours de livraison.`
        ],

        shipment_delivered: [
            "Livraison confirmee",
            `La livraison numero ${id} a ete confirmee.`
        ],

        seller_delivery: [
            "Votre livraison est confirmee",
            `La livraison numero ${id} a ete confirmee par le client.`
        ],

        claim_created: [
            "Nouvelle reclamation",
            `Une reclamation numero ${id} necessite votre attention.`
        ],

        claim_decision: [
            "Decision concernant votre reclamation",
            `Une decision est disponible pour la reclamation numero ${id}.`
        ]
    };

    if (!Object.hasOwn(definitions, type)) {
        throw new Error("INVALID_EVENT_TYPE");
    }

    const [subject, body] = definitions[type];

    const name = String(user.first_name || "").slice(0, 80);

    const text = [
        `Bonjour ${name},`,
        body,
        "Consultez votre espace SunuShop pour plus de details.",
        "L'equipe SunuShop"
    ].join("\n\n");

    const html = `
        <div style="background:#f4f7f5;padding:24px;font-family:Arial,sans-serif">
            <div style="max-width:600px;margin:auto;background:#ffffff;border-radius:12px;overflow:hidden">

                <div style="background:#087f5b;color:#ffffff;padding:30px;text-align:center">
                    <h1 style="margin:0">SunuShop</h1>
                    <p>Achetez. Vendez. Grandissez.</p>
                </div>

                <div style="padding:28px;color:#24332c">
                    <h2>${escapeHtml(subject)}</h2>
                    <p>Bonjour ${escapeHtml(name)},</p>
                    <p>${escapeHtml(body)}</p>

                    <div style="background:#e8f7ef;padding:18px;border-radius:8px">
                        Consultez votre espace SunuShop
                        pour plus de details.
                    </div>

                    <p>Merci pour votre confiance.</p>
                    <strong>L'equipe SunuShop</strong>
                </div>

                <div style="background:#f0f4f2;padding:18px;text-align:center;color:#66736c;font-size:12px">
                    SunuShop - Notification automatique
                </div>

            </div>
        </div>
    `;

    return { subject, text, html };
}

module.exports = { buildTemplate };