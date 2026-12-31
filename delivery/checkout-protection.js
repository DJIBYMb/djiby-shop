"use strict";

function installCheckoutProtection(app, options = {}) {

    if (options.enabled !== true) {
        return false;
    }

    app.post("/api/v2/checkout", (req, res) => {

        return res.status(410).json({
            error: "Utilisez le nouveau parcours de livraison.",
            code: "DELIVERY_CHECKOUT_REQUIRED",
            replacement: "/api/v3/checkout"
        });

    });

    return true;
}

module.exports = {
    installCheckoutProtection
};
