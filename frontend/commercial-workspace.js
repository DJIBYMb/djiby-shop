
"use strict";

window.CommercialWorkspace = function(options) {

    const {role,request} = options;

    let generation = 0;
    let busy = false;

    const labels = {
        cancellation:"Annulation",
        return:"Retour",
        refund:"Remboursement",
        dispute:"Litige",
        pending:"En attente",
        seller_replied:"Reponse du vendeur",
        escalated:"Transmis a l'administration",
        approved:"Approuve",
        rejected:"Refuse",
        closed:"Ferme",
        simulation_recorded:"Transaction simulee",
        simulation_pending:"Simulation en attente",
        not_connected:"Non connecte",
        restricted:"Restreint",
        active:"Actif",
        disabled:"Desactive"
    };

    function el(tag,text,className) {

        const node = document.createElement(tag);

        if (text !== undefined) node.textContent = text;
        if (className) node.className = className;

        return node;
    }

    function label(value) {
        return labels[value] || String(value ?? "-");
    }

    function money(value,currency) {

        return new Intl.NumberFormat("fr-FR",{
            style:"currency",
            currency
        }).format(currency==="EUR" ? value/100 : value);
    }

    function card(title) {

        const node = el("article",undefined,"mp-commercial-card");

        node.append(el("h3",title));

        return node;
    }

    const dialog = el("dialog",undefined,"mp-commercial-dialog");
    const header = el("header",undefined,"mp-commercial-header");
    const title = el("h2","Espace commercial");
    const content = el("div",undefined,"mp-commercial-content");
    const feedback = el("p",undefined,"mp-commercial-feedback");

    feedback.setAttribute("role","status");

    function action(text,fn) {

        const node = el("button",text,"mp-commercial-button");

        node.type = "button";

        node.addEventListener("click",async()=>{

            if (busy) return;

            busy = true;
            node.disabled = true;
            feedback.textContent = "";

            try {
                await fn();
            } catch(error) {
                feedback.textContent =
                    error.message || "Operation impossible";
            } finally {
                busy = false;
                node.disabled = false;
            }
        });

        return node;
    }

    function close() {

        generation++;
        content.replaceChildren();
        feedback.textContent = "";

        if (dialog.open) dialog.close();
    }

    header.append(title,action("Fermer",close));

    dialog.append(header,feedback,content);

    document.body.append(dialog);

    dialog.addEventListener("close",()=>{

        generation++;
        content.replaceChildren();
        feedback.textContent = "";
    });

    function open(name) {

        generation++;
        title.textContent = name;
        content.replaceChildren();
        feedback.textContent = "";

        if (!dialog.open) dialog.showModal();

        return generation;
    }

    const prefix = role==="client"
        ? "/api/v3/claims"
        : "/api/v3/"+role+"/claims";

    function active(status) {

        return [
            "pending",
            "seller_replied",
            "escalated"
        ].includes(status);
    }

    async function showClaims() {

        const current = open("Reclamations et litiges");

        const rows = await request(prefix);

        if (current!==generation) return;

        if (role==="client") {

            content.append(action(
                "Nouvelle reclamation",
                showNewClaim
            ));
        }

        if (!rows.length) {
            content.append(el("p","Aucune reclamation."));
        }

        for (const row of rows) {

            const node = card(
                "#"+row.id+" - "+label(row.type)
            );

            node.append(
                el("p",row.product_name || ""),
                el("p","Statut : "+label(row.status)),
                action("Consulter",()=>showClaim(row.id))
            );

            content.append(node);
        }

        if (role==="admin" && rows.length===100) {

            content.append(el("p",
                "Affichage des 100 reclamations les plus recentes."
            ));
        }
    }

    async function showNewClaim() {

        const current = open("Nouvelle reclamation");

        const rows = await request("/api/v2/orders");

        if (current!==generation) return;

        const product = el("select");
        const type = el("select");
        const reason = el("textarea");

        product.setAttribute("aria-label","Produit commande");
        type.setAttribute("aria-label","Type de reclamation");
        reason.setAttribute("aria-label","Motif");

        reason.placeholder = "Expliquez votre demande";
        reason.maxLength = 2000;

        for (const row of rows) {

            const option = el("option",
                "#"+row.id+" - "+(row.name || "Produit")+
                " - "+row.fulfillment
            );

            option.value = row.id;
            product.append(option);
        }

        for (const value of [
            "cancellation","return","refund","dispute"
        ]) {

            const option = el("option",label(value));
            option.value = value;
            type.append(option);
        }

        content.append(action("Retour",showClaims));

        if (!rows.length) {

            content.append(el("p","Aucune commande disponible."));
            return;
        }

        content.append(
            el("label","Produit concerne"),
            product,
            el("label","Type de demande"),
            type,
            el("label","Motif"),
            reason,
            action("Envoyer la demande",async()=>{

                if (reason.value.trim().length<3) {
                    throw new Error("Precisez votre motif.");
                }

                await request(prefix,{
                    method:"POST",
                    body:{
                        itemId:Number(product.value),
                        type:type.value,
                        reason:reason.value.trim()
                    }
                });

                await showClaims();
            })
        );
    }

    async function showClaim(id) {

        const current = open("Reclamation #"+id);

        const data = await request(prefix+"/"+id);

        if (current!==generation) return;

        const claim = data.claim;

        content.append(
            action("Retour",showClaims),
            el("h3",label(claim.type)),
            el("p","Statut : "+label(claim.status)),
            el("p",claim.reason)
        );

        const messages = card("Conversation");

        for (const row of data.messages || []) {

            const node = el("div",undefined,"mp-commercial-message");

            node.append(
                el("strong",{
                    buyer:"Client",
                    seller:"Vendeur",
                    admin:"Administration"
                }[row.role] || row.role),
                el("p",row.message)
            );

            messages.append(node);
        }

        content.append(messages);

        if (active(claim.status) && role!=="admin") {

            const message = el("textarea");

            message.placeholder = "Votre message";
            message.maxLength = 3000;

            content.append(
                message,
                action("Envoyer",async()=>{

                    if (message.value.trim().length<3) {
                        throw new Error("Message trop court.");
                    }

                    await request(prefix+"/"+id+"/messages",{
                        method:"POST",
                        body:{message:message.value.trim()}
                    });

                    await showClaim(id);
                })
            );
        }

        if (role==="client" &&
            ["pending","seller_replied"].includes(claim.status)) {

            content.append(action(
                "Demander une intervention administrative",
                async()=>{

                    if (!confirm("Transmettre cette reclamation ?")) return;

                    await request(prefix+"/"+id+"/escalate",{
                        method:"POST"
                    });

                    await showClaim(id);
                }
            ));
        }

        if (role==="admin" && active(claim.status)) {

            const decision = card("Decision administrative");
            const reason = el("textarea");

            reason.placeholder = "Motif de la decision";
            reason.maxLength = 2000;

            decision.append(reason);

            for (const status of ["approved","rejected"]) {

                decision.append(action(label(status),async()=>{

                    if (reason.value.trim().length<3) {
                        throw new Error("Motif obligatoire.");
                    }

                    if (!confirm("Confirmer cette decision ?")) return;

                    await request(prefix+"/"+id,{
                        method:"PATCH",
                        body:{
                            status,
                            reason:reason.value.trim()
                        }
                    });

                    await showClaim(id);
                }));
            }

            content.append(decision);
        }

        if (role==="admin" &&
            claim.status==="approved" &&
            claim.type==="refund") {

            content.append(action(
                "Preparer le remboursement simule",
                async()=>{

                    if (!confirm("Preparer la simulation ?")) return;

                    const result = await request(
                        prefix+"/"+id+"/refund",
                        {method:"POST"}
                    );

                    feedback.textContent =
                        "Simulation preparee : "+
                        money(result.amount,result.currency);
                }
            ));
        }

        const history = card("Historique");

        for (const row of data.history || []) {

            history.append(el("p",
                row.action+" - "+
                new Date(row.created_at*1000)
                    .toLocaleString("fr-FR")
            ));
        }

        content.append(history);
    }

    async function showStripe() {

        const current = open("Stripe Connect");

        const data = await request(
            "/api/v3/seller/stripe/status"
        );

        if (current!==generation) return;

        const node = card("Compte financier vendeur");

        node.append(
            el("p","Pays : "+data.country),
            el("p","Prestataire : Stripe"),
            el("p","Statut : "+label(
                data.account?.status || "not_connected"
            )),
            el("p","Paiements et versements reels desactives."),
            el("p","Eligibilite Stripe non encore verifiee.")
        );

        node.append(action("Preparer mon compte Stripe",async()=>{

            await request("/api/v3/seller/stripe/prepare",{
                method:"POST"
            });

            await showStripe();
        }));

        content.append(node);
    }

    async function showSellerPayments() {

        const current = open("Mes transactions");

        const rows = await request("/api/v3/seller/payments");

        if (current!==generation) return;

        content.append(el("p","Mode simulation - aucun argent reel."));

        if (!rows.length) {
            content.append(el("p","Aucune transaction enregistree."));
        }

        for (const row of rows) {

            const node = card("Transaction #"+row.id);

            node.append(
                el("p","Vente : "+money(row.gross,row.currency)),
                el("p","Commission : "+money(row.commission,row.currency)),
                el("p","Revenu : "+money(row.seller_net,row.currency)),
                el("p",label(row.status))
            );

            content.append(node);
        }
    }

    async function showAdminPayments() {

        const current = open("Supervision Stripe");

        const summary = await request(
            "/api/v3/admin/payments/summary"
        );

        const rows = await request(
            "/api/v3/admin/payments/transactions"
        );

        if (current!==generation) return;

        content.append(el("p",
            "Mode simulation - paiements reels desactives."
        ));

        for (const row of summary.allocations || []) {

            const node = card("Synthese "+row.currency);

            node.append(
                el("p","Ventes : "+money(row.gross,row.currency)),
                el("p","Commissions : "+money(row.commission,row.currency)),
                el("p","Revenus vendeurs : "+money(row.seller_net,row.currency))
            );

            content.append(node);
        }

        for (const row of rows) {

            const node = card("Transaction #"+row.id);

            node.append(
                el("p","Commande #"+row.order_id),
                el("p",money(row.amount,row.currency)),
                el("p",label(row.status))
            );

            content.append(node);
        }

        const orderId = el("input");

        orderId.type = "number";
        orderId.min = "1";
        orderId.placeholder = "Numero de commande";

        content.append(
            orderId,
            action("Enregistrer une transaction simulee",async()=>{

                const id = Number(orderId.value);

                if (!Number.isSafeInteger(id) || id<1) {
                    throw new Error("Numero de commande invalide.");
                }

                await request(
                    "/api/v3/admin/payments/simulate/"+id,
                    {method:"POST"}
                );

                await showAdminPayments();
            })
        );
    }

    const navigation = el(
        "nav",undefined,"mp-commercial-navigation"
    );

    navigation.setAttribute("aria-label","Services commerciaux");

    navigation.append(action("Reclamations",showClaims));

    if (role==="seller") {

        navigation.append(
            action("Stripe Connect",showStripe),
            action("Transactions",showSellerPayments)
        );
    }

    if (role==="admin") {

        navigation.append(
            action("Supervision Stripe",showAdminPayments)
        );
    }

    if (role==="client") {

        const link = el("a","Espace vendeur");
        link.href = "/seller/";
        navigation.append(link);

    } else {

        const link = el("a","Espace client");
        link.href = "/client/";
        navigation.append(link);
    }

    document.body.prepend(navigation);

    window.addEventListener("session-expired",close);
    window.addEventListener("pagehide",close);

    return {close};
};
