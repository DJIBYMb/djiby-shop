"use strict";

(()=>{
    const role = "admin";

    const api = role === "client"
        ? window.MarketplaceAPI
        : role === "seller"
            ? window.SellerAPI
            : window.AdminAPI;

    const base = "/api/v3/stripe-test";

    if (!api || typeof api.request !== "function") {
        console.warn("SunuShop Stripe : API indisponible");
        return;
    }

    function node(tag,text,className) {

        const element = document.createElement(tag);

        if (text !== undefined) {
            element.textContent = String(text);
        }

        if (className) {
            element.className = className;
        }

        return element;
    }

    function money(value,currency) {

        if (!Number.isSafeInteger(value)) {
            return "Indisponible";
        }

        return new Intl.NumberFormat("fr-FR",{
            style:"currency",
            currency
        }).format(
            currency === "EUR" ? value/100 : value
        );
    }

    const panel = node(
        "section",
        undefined,
        "sunu-stripe-panel"
    );

    panel.id = "sunushop-stripe-finance";

    const title = node("h2",
        role === "client"
            ? "Paiement Stripe"
            : role === "seller"
                ? "Portefeuille Stripe"
                : "Supervision Stripe"
    );

    const notice = node(
        "div",
        "MODE TEST - Aucun argent reel. Retraits et remboursements automatiques suspendus.",
        "sunu-stripe-notice"
    );

    const controls = node("div");

    const output = node("div");

    const message = node(
        "div",
        "",
        "sunu-stripe-message"
    );

    message.setAttribute("role","status");

    panel.append(
        title,
        notice,
        controls,
        message,
        output
    );

    const launcher = node(
        "button",
        "Espace financier Stripe"
    );

    launcher.type = "button";

    const wrapper = node("section");

    wrapper.className = "sunu-stripe-panel";

    wrapper.append(launcher,panel);

    panel.hidden = true;

    let generation = 0;
    let busy = false;

    function clear() {

        generation++;

        output.replaceChildren();

        message.textContent = "";

        panel.hidden = true;
    }

    window.addEventListener(
        "session-expired",
        clear
    );

    document.addEventListener("click",event=>{

        if (event.target.closest(
            "#logout,[data-action='logout']"
        )) {
            clear();
        }

    },true);

    function button(label,action) {

        const control = node("button",label);

        control.type = "button";

        control.addEventListener("click",async()=>{

            if (busy) return;

            busy = true;

            const current = generation;

            control.disabled = true;

            message.textContent = "Chargement...";

            try {

                await action(current);

            } catch(error) {

                if (current === generation) {

                    message.textContent =
                        "Operation indisponible : " +
                        error.message;
                }

            } finally {

                busy = false;

                control.disabled = false;
            }
        });

        controls.append(control);

        return control;
    }

    async function status() {

        const result = await api.request(
            base+"/status"
        );

        if (
            result.testMode !== true ||
            result.realPaymentsEnabled !== false
        ) {
            throw new Error(
                "Configuration Stripe non autorisee"
            );
        }

        return result;
    }

    function card(grid,label,value) {

        const item = node(
            "div",
            label,
            "sunu-stripe-card"
        );

        item.append(node("strong",value));

        grid.append(item);
    }

    if (role === "client") {

        const label = node(
            "label",
            "Numero de commande : "
        );

        const input = node("input");

        input.type = "number";
        input.min = "1";
        input.step = "1";

        label.append(input);

        controls.append(label);

        function orderId() {

            const id = Number(input.value);

            if (
                !Number.isSafeInteger(id) ||
                id <= 0
            ) {
                throw new Error(
                    "Numero de commande invalide"
                );
            }

            return id;
        }

        button("Consulter le paiement",async(current)=>{

            await status();

            const result = await api.request(
                base+"/orders/"+orderId()
            );

            if (current !== generation) return;

            output.replaceChildren();

            const grid = node(
                "div",
                undefined,
                "sunu-stripe-grid"
            );

            card(
                grid,
                "Commande",
                result.orderId || orderId()
            );

            card(
                grid,
                "Statut",
                result.paymentStatus ||
                result.status ||
                "Indisponible"
            );

            card(
                grid,
                "Montant",
                money(result.amount,result.currency)
            );

            output.append(grid);

            message.textContent =
                "Statut actualise.";
        });

        button("Payer avec Stripe - Test",async(current)=>{

            const configuration = await status();

            if (configuration.checkoutEnabled !== true) {

                throw new Error(
                    "Paiement Stripe desactive"
                );
            }

            const result = await api.request(
                base+"/checkout/"+orderId(),
                {method:"POST"}
            );

            if (current !== generation) return;

            if (result.testMode !== true) {

                throw new Error(
                    "Session de paiement non autorisee"
                );
            }

            const url = new URL(
                result.checkoutUrl
            );

            if (
                url.origin !==
                    "https://checkout.stripe.com" ||
                url.username ||
                url.password
            ) {

                throw new Error(
                    "Adresse Stripe invalide"
                );
            }

            window.location.assign(url.href);
        });

        button("Verifier mon paiement",async(current)=>{

            await status();

            const result = await api.request(
                base+"/orders/"+orderId()+"/verify",
                {method:"POST"}
            );

            if (current !== generation) return;

            message.textContent =
                "Verification terminee. Consultez le statut de la commande.";

            output.replaceChildren();
        });

        const query = new URLSearchParams(
            window.location.search
        );

        const returnedOrder = Number(
            query.get("order")
        );

        if (
            Number.isSafeInteger(returnedOrder) &&
            returnedOrder > 0
        ) {

            input.value = String(returnedOrder);

            panel.hidden = false;

            message.textContent =
                "Connectez-vous puis verifiez le paiement.";
        }
    }

    if (role === "seller") {

        const currency = node("select");

        for (const value of ["EUR","XOF"]) {

            const option = node(
                "option",
                value === "XOF" ? "FCFA" : "EUR"
            );

            option.value = value;

            currency.append(option);
        }

        controls.append(currency);

        button("Actualiser le portefeuille",async(current)=>{

            await status();

            const selected = currency.value;

            const result = await api.request(
                base+"/seller/wallet/history?currency="+selected
            );

            if (current !== generation) return;

            const balance = result.balance;

            if (
                !balance ||
                balance.currency !== selected ||
                balance.testMode !== true
            ) {

                throw new Error(
                    "Portefeuille non valide"
                );
            }

            const grid = node(
                "div",
                undefined,
                "sunu-stripe-grid"
            );

            const fields = [

                ["Ventes nettes","netSales"],

                ["Solde a venir","upcoming"],

                ["Liberation en attente","pendingRelease"],

                ["Solde disponible test","available"],

                ["Solde bloque","blocked"],

                ["Remboursements reserves","refundReserved"],

                ["Retirable","withdrawable"]
            ];

            for (const [label,key] of fields) {

                card(
                    grid,
                    label,
                    money(balance[key],selected)
                );
            }

            const history = node(
                "div",
                undefined,
                "sunu-stripe-history"
            );

            history.append(
                node("h3","Historique des ventes")
            );

            for (const item of result.items || []) {

                const row = node("article");

                row.append(
                    node(
                        "strong",
                        "Commande #"+item.orderId
                    ),
                    node(
                        "p",
                        "Vente : "+
                        money(item.gross,selected)
                    ),
                    node(
                        "p",
                        "Commission : "+
                        money(item.commission,selected)
                    ),
                    node(
                        "p",
                        "Revenu net : "+
                        money(item.net,selected)
                    )
                );

                history.append(row);
            }

            output.replaceChildren(grid,history);

            message.textContent =
                "Portefeuille test actualise.";
        });
    }

    if (role === "admin") {

                /* SUNUSHOP_FINAL_C2D */

        button("Statistiques financieres Stripe",async(current)=>{

            await status();

            const result = await api.request(
                "/api/v3/admin/stripe-test/summary"
            );

            if (current !== generation) return;

            if (
                result.testMode !== true ||
                result.realFundsAvailable !== false
            ) {

                throw new Error(
                    "Configuration financiere non autorisee"
                );
            }

            output.replaceChildren();

            for (const totals of result.currencies || []) {

                const currency = totals.currency;

                output.append(
                    node(
                        "h3",
                        currency === "XOF" ? "FCFA" : "EUR"
                    )
                );

                const grid = node(
                    "div",
                    undefined,
                    "sunu-stripe-grid"
                );

                const fields = [

                    ["Paiements confirmes","confirmedPayments"],

                    ["Ventes marchandises","merchandise"],

                    ["Commissions SunuShop","commissions"],

                    ["Revenus vendeurs","sellerNet"],

                    ["Frais de livraison","shipping"],

                    ["Soldes a venir","upcoming"],

                    ["Liberations en attente","pendingRelease"],

                    ["Soldes disponibles test","available"],

                    ["Fonds bloques","blocked"],

                    ["Remboursements reserves","refundReserved"],

                    ["Montants a verifier","unclassified"]
                ];

                for (const [label,key] of fields) {

                    card(
                        grid,
                        label,
                        money(totals[key],currency)
                    );
                }

                card(
                    grid,
                    "Nombre de paiements",
                    totals.paymentCount
                );

                output.append(grid);
            }

            const anomalies = result.anomalies || [];

            output.append(
                node(
                    "h3",
                    "Anomalies financieres : "+anomalies.length
                )
            );

            for (const anomaly of anomalies) {

                output.append(
                    node(
                        "p",
                        [
                            anomaly.code,
                            anomaly.currency,
                            anomaly.orderId
                                ? "Commande #"+anomaly.orderId
                                : "",
                            anomaly.sellerId
                                ? "Vendeur #"+anomaly.sellerId
                                : ""
                        ].filter(Boolean).join(" - ")
                    )
                );
            }

            message.textContent =
                "Statistiques Stripe test actualisees.";
        });

        button("Transactions Stripe",async(current)=>{

            await status();

            const result = await api.request(
                "/api/v3/admin/stripe-test/transactions"
            );

            if (current !== generation) return;

            if (result.testMode !== true) {

                throw new Error(
                    "Transactions non autorisees"
                );
            }

            const history = node(
                "div",
                undefined,
                "sunu-stripe-history"
            );

            history.append(
                node("h3","Dernieres transactions Stripe test")
            );

            for (const item of result.items || []) {

                const row = node("article");

                row.append(

                    node(
                        "strong",
                        "Commande #"+item.order_id
                    ),

                    node(
                        "p",
                        money(item.amount,item.currency)
                    ),

                    node(
                        "p",
                        "Statut : "+item.status
                    )
                );

                history.append(row);
            }

            output.replaceChildren(history);

            message.textContent =
                "Transactions actualisees.";
        });
button("Verifier le systeme Stripe",async(current)=>{

            const result = await status();

            if (current !== generation) return;

            const grid = node(
                "div",
                undefined,
                "sunu-stripe-grid"
            );

            card(grid,"Environnement","TEST");

            card(
                grid,
                "Paiement test",
                result.checkoutEnabled === true
                    ? "Active"
                    : "Desactive"
            );

            card(grid,"Paiements reels","Desactives");

            card(
                grid,
                "Webhook",
                result.webhookConfigured === true
                    ? "Configure"
                    : "Non configure"
            );

            card(grid,"Retraits","Suspendus");

            card(grid,"Remboursements","Suspendus");

            output.replaceChildren(grid);

            message.textContent =
                "Configuration Stripe actualisee.";
        });
    }

    launcher.addEventListener("click",()=>{

        if (!panel.hidden) {

            clear();

        } else {

            panel.hidden = false;
        }
    });

    document.body.append(wrapper);

})();