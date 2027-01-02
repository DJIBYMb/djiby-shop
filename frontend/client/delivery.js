"use strict";

let deliveryQuote = null;
let deliveryRequest = null;
let deliveryBusy = false;

async function loadDeliveryPanel() {
    const panel = document.getElementById("delivery-panel");
    panel.replaceChildren();
    deliveryQuote = null;

    const addresses = await api.request("/api/v3/addresses");

    const select = element("select");
    const result = element("div");

    const promotionInput=element("input");

    promotionInput.type="text";
    promotionInput.maxLength=32;

    promotionInput.placeholder=
        "Votre code promotionnel";

    promotionInput.setAttribute(
        "aria-label",
        "Code promotionnel"
    );

    promotionInput.addEventListener("input",()=>{

        deliveryQuote=null;
        result.replaceChildren();

    });

    for (const address of addresses) {
        const option = element("option",
            address.recipient + " - " + address.city);
        option.value = address.id;
        option.selected = Boolean(address.is_default);
        select.append(option);
    }

    const pickupChoices=[];
    const options=await api.request("/api/v3/pickup-options");
    for(const shop of options){
        const input=element("input"); input.type="checkbox";
        const label=element("label");
        label.append(input,element("span"," Retrait gratuit : "+shop.shop_name+" - "+shop.address+" - "+shop.opening_hours));
        input.addEventListener("change",()=>{deliveryQuote=null;result.replaceChildren();});
        pickupChoices.push({input,id:shop.shop_id}); panel.append(label);
    }
    select.addEventListener("change",()=>{deliveryQuote=null;result.replaceChildren();});
    const editor = element("div");
    const fields = {};

    for (const [name, label] of [
        ["recipient","Nom du destinataire"],
        ["phone","Telephone"],
        ["city","Ville"],
        ["postalCode","Code postal"],
        ["addressLine","Adresse"],
        ["additionalInfo","Complement"]
    ]) {
        const input = element("input");
        input.placeholder = label;
        input.setAttribute("aria-label", label);
        fields[name] = input;
        editor.append(input);
    }

    const country = element("select");

    for (const code of ["FR","SN"]) {
        const option = element("option",
            code === "FR" ? "France" : "Senegal");
        option.value = code;
        country.append(option);
    }

    editor.append(country);


    let editingAddressId = null;
    let addressBusy = false;

    const editingLabel = element("p","");
    const primary = element("input");

    primary.type = "checkbox";

    const primaryLabel = element("label");
    primaryLabel.append(
        primary,
        element("span"," Adresse principale")
    );

    editor.append(editingLabel,primaryLabel);

    function resetAddressEditor(){

        editingAddressId = null;
        editingLabel.textContent = "";
        primary.checked = false;

        for(const input of Object.values(fields)){
            input.value = "";
        }

        country.value = "FR";
    }

    editor.append(button("Modifier cette adresse",async()=>{

        if(deliveryBusy || deliveryRequest || addressBusy){
            throw new Error("Une commande ou modification est en cours.");
        }

        const address = addresses.find(
            row => String(row.id) === select.value
        );

        if(!address){
            throw new Error("Selectionnez une adresse.");
        }

        editingAddressId = address.id;

        const values = {
            recipient:address.recipient,
            phone:address.phone,
            city:address.city,
            postalCode:address.postal_code,
            addressLine:address.address_line,
            additionalInfo:address.additional_info
        };

        for(const [name,input] of Object.entries(fields)){
            input.value = values[name] || "";
        }

        country.value = address.country;
        primary.checked = Boolean(address.is_default);

        editingLabel.textContent =
            "Modification de votre adresse";

        deliveryQuote = null;
        result.replaceChildren();

    }));

    editor.append(button("Annuler la modification",async()=>{

        if(addressBusy) return;

        resetAddressEditor();

    }));

    editor.append(button("Enregistrer adresse", async () => {

        if(addressBusy || deliveryBusy || deliveryRequest){
            throw new Error("Une operation est deja en cours.");
        }

        addressBusy = true;

        try {

            const body = {
                country:country.value,
                isDefault:primary.checked
            };

            for(const [name,input] of Object.entries(fields)){
                body[name] = input.value.trim();
            }

            const updating = editingAddressId !== null;

            await api.request(
                "/api/v3/addresses" +
                (updating ? "/" + editingAddressId : ""),
                {
                    method:updating ? "PUT" : "POST",
                    body
                }
            );

            deliveryQuote = null;

            message(updating
                ? "Adresse modifiee."
                : "Adresse ajoutee.");

            await loadDeliveryPanel();

        } finally {
            addressBusy = false;
        }
    }));

    panel.append(
        element("h3","Adresse de livraison"),
        editor,
        select,
        element("h3","Code promotionnel"),
        promotionInput,
        result
    );

    select.addEventListener("change", () => {
        deliveryQuote = null;
        result.replaceChildren();
    });


    panel.append(button("Definir comme adresse principale",async()=>{

        if(addressBusy || deliveryBusy || deliveryRequest){
            throw new Error("Une operation est en cours.");
        }

        if(!select.value){
            throw new Error("Selectionnez une adresse.");
        }

        addressBusy = true;

        try {

            await api.request(
                "/api/v3/addresses/" +
                select.value + "/default",
                {method:"PATCH"}
            );

            deliveryQuote = null;

            message("Adresse principale enregistree.");

            await loadDeliveryPanel();

        } finally {
            addressBusy = false;
        }

    }));

    panel.append(button("Supprimer cette adresse", async () => {

        if(addressBusy || deliveryBusy || deliveryRequest){
            throw new Error("Une operation est en cours.");
        }
        if (!select.value || !confirm("Supprimer cette adresse ?")) return;

        await api.request("/api/v3/addresses/" + select.value, {
            method:"DELETE"
        });

        await loadDeliveryPanel();
    }));


    panel.append(button("Calculer la livraison", async () => {

        if(addressBusy || deliveryBusy || deliveryRequest){
            throw new Error("Une operation est en cours.");
        }

        if(editingAddressId !== null){
            throw new Error(
                "Enregistrez ou annulez la modification."
            );
        }


        deliveryQuote = null;
        result.replaceChildren();

        const promotionCode=
            promotionInput.value.trim()
                .toUpperCase() || null;

        if(promotionCode &&
           !/^[A-Z0-9-]{3,32}$/.test(promotionCode))
            throw new Error("Code promotionnel invalide.");

        const quote = await api.request("/api/v3/delivery/quote", {
            method:"POST",
            body:{
                addressId:select.value
                    ? Number(select.value)
                    : null,

                pickupShops:pickupChoices
                    .filter(x=>x.input.checked)
                    .map(x=>x.id),

                promotionCode
            }
        });

        if(
            promotionCode!==
            (promotionInput.value.trim()
                .toUpperCase() || null)
        ) return;

        deliveryQuote={
            ...quote,
            promotionCode
        };

        for (const row of quote.shipments || []) {
            result.append(element("p",
                row.shopName + (row.pickup ? " - Retrait gratuit : " : " : ") +
                money(row.shippingFee,row.currency) +
                " - " + row.minDays + " a " +
                row.maxDays + " jours"));
        }

        for(const shipment of quote.shipments || []){

            if(!shipment.promotion)
                continue;

            const offer=shipment.promotion;

            const card=element(
                "article",
                undefined,
                "sunu-promo-card"
            );

            card.append(
                element("h3",offer.title),
                element(
                    "strong",
                    "Economies : "+
                    money(offer.savings,shipment.currency),
                    "sunu-promo-discount"
                )
            );

            for(const item of shipment.items || []){

                if(!item.promotionId)
                    continue;

                const prices=element("p");

                prices.append(
                    element(
                        "del",
                        money(
                            item.originalUnitPrice,
                            shipment.currency
                        )
                    ),
                    element(
                        "strong",
                        "  "+money(
                            item.unitPrice,
                            shipment.currency
                        ),
                        "sunu-promo-discount"
                    ),
                    element(
                        "span",
                        " x "+item.quantity
                    )
                );

                card.append(prices);
            }

            if(offer.shippingDiscount>0){

                card.append(element(
                    "p",
                    "Livraison gratuite"
                ));
            }

            const countdown=element(
                "p",
                "",
                "sunu-promo-countdown"
            );

            card.append(countdown);

            result.append(card);

            function tick(){

                const remaining=Math.max(
                    0,
                    offer.endsAt-
                    Math.floor(Date.now()/1000)
                );

                const hours=Math.floor(
                    remaining/3600
                );

                const minutes=Math.floor(
                    remaining%3600/60
                );

                const seconds=remaining%60;

                countdown.textContent=remaining>0
                    ? "Fin dans : "+
                        hours+" h "+
                        minutes+" min "+
                        seconds+" s"
                    : "Promotion expiree";

                if(
                    remaining>0 &&
                    countdown.isConnected
                ){

                    setTimeout(tick,1000);

                }else if(
                    remaining===0 &&
                    countdown.isConnected
                ){

                    deliveryQuote=null;
                }
            }

            tick();
        }

        for (const row of quote.totals || []) {
            result.append(element("h3",
                "Total avec livraison : " +
                money(row.total,row.currency)));
        }
    }));
}

async function submitDeliveryOrder() {
    if (deliveryBusy) return;

    requireConnection();

    if (!deliveryQuote && !deliveryRequest) {
        throw new Error("Calculez les frais de livraison.");
    }

    if (!deliveryRequest) {
        if (!confirm("Confirmer cette commande simulee ?")) return;

        deliveryRequest = {
            key:crypto.randomUUID(),
            body:{
                addressId:deliveryQuote.addressId,
                quoteHash:deliveryQuote.quoteHash,
                pickupShops:deliveryQuote.pickupShops,
                promotionCode:deliveryQuote.promotionCode ?? null
            }
        };
    }

    deliveryBusy = true;

    try {
        await api.request("/api/v3/checkout", {
            method:"POST",
            headers:{
                "idempotency-key":deliveryRequest.key
            },
            body:deliveryRequest.body
        });

        deliveryRequest = null;
        deliveryQuote = null;

        message("Commande simulee enregistree.");
        await showPage("orders");

    } finally {
        deliveryBusy = false;
    }
}

async function loadClientShipments() {
    const panel = document.getElementById("shipment-panel");
    panel.replaceChildren();

    const rows = await api.request("/api/v3/shipments");

    const pickups=await api.request("/api/v3/pickups");
    for(const p of pickups){
        const node=element("article",undefined,"item");
        node.append(element("h3","Retrait #"+p.id+" - "+p.shop_name),element("p",p.address_snapshot+" - "+p.opening_hours_snapshot),element("p",p.instructions_snapshot),element("p",pickup25Label(p.status)));
        if(p.status==="ready") node.append(button("Afficher / renouveler le code",async()=>{const r=await api.request("/api/v3/pickups/"+p.id+"/code",{method:"POST"});alert("Code de retrait : "+r.code); }));
        if(p.status==="collected") node.append(button("Confirmer la reception",async()=>{if(confirm("Produit recu ?")){await api.request("/api/v3/pickups/"+p.id+"/confirm",{method:"POST"});
                    /* SUNUSHOP_PICKUP_REVIEW_REFRESH_G9 */
                    if(api.connected() && !$("orders").hidden){
                        await Promise.all([
                            loadOrders(),
                            loadClientShipments()
                        ]);
                    }}}));
        panel.append(node);
    }
    for (const row of rows) {
        if(row.is_pickup) continue;
        const node = element("article",undefined,"item");

        node.append(
            element("h3","Colis #" + row.id),
            element("p",row.shop_name || ""),
            element("p","Statut : " + delivery25Status(row.status)),
            element("p","Suivi : " + (row.tracking_number || "-"))
        );


        node.append(
            element("p",
                "Transporteur : " + (row.carrier || "-")),
            element("p",
                "Reception estimee : " +
                delivery25Date(
                    Number(row.created_at) +
                    Number(row.min_days) * 86400
                ) +
                " au " +
                delivery25Date(delivery25Deadline(row))
            )
        );

        if (delivery25Late(row)) {
            node.append(
                element("p","Delai estime depasse")
            );
        }

        const detailsPanel = element("div");

        node.append(
            button("Historique du colis", async () => {
                const details = await api.request(
                    "/api/v3/shipments/" + row.id
                );

                detailsPanel.replaceChildren();

                detailsPanel.append(
                    element("h3","Articles du colis")
                );

                for (const item of details.items || []) {
                    detailsPanel.append(
                        element("p",
                            item.name + " x " + item.quantity)
                    );
                }

                detailsPanel.append(
                    element("h3","Historique de livraison")
                );

                for (const event of details.history || []) {
                    detailsPanel.append(
                        element("p",
                            delivery25Date(event.created_at) +
                            " - " +
                            delivery25Status(event.status))
                    );
                }
            }),
            detailsPanel
        );


        if(row.status === "shipped"){

            const claimPanel = element("div");

            let claimBusy = false;
            let claimLoading = false;

            node.append(
                button("Signaler un colis non recu",async()=>{

                    if(claimBusy || claimLoading) return;

                    claimLoading = true;

                    try {

                        const details = await api.request(
                            "/api/v3/shipments/" + row.id
                        );

                        claimPanel.replaceChildren();

                        if(details.status !== "shipped"){
                            throw new Error(
                                "Ce colis ne peut plus etre signale."
                            );
                        }

                        const items = (details.items || [])
                            .filter(item =>
                                item.fulfillment === "shipped"
                            );

                        if(!items.length){
                            throw new Error(
                                "Aucun article disponible."
                            );
                        }

                        const selectItem = element("select");

                        for(const item of items){

                            const option = element(
                                "option",
                                item.name + " x " + item.quantity
                            );

                            option.value = item.id;

                            selectItem.append(option);
                        }

                        const reason = element("textarea");

                        reason.placeholder =
                            "Expliquez votre probleme";

                        reason.maxLength = 2000;

                        claimPanel.append(
                            element("h3","Colis non recu"),
                            element("p","Article concerne"),
                            selectItem,
                            reason
                        );

                        claimPanel.append(
                            button("Envoyer la reclamation",async()=>{

                                if(claimBusy) return;

                                const explanation =
                                    reason.value.trim();

                                if(explanation.length < 3){
                                    throw new Error(
                                        "Expliquez votre probleme."
                                    );
                                }

                                if(!confirm(
                                    "Envoyer cette reclamation au vendeur ?"
                                )) return;

                                claimBusy = true;

                                try {

                                    const response =
                                        await api.request(
                                            "/api/v3/claims",
                                            {
                                                method:"POST",
                                                body:{
                                                    itemId:Number(
                                                        selectItem.value
                                                    ),
                                                    type:"dispute",
                                                    reason:
                                                        "Colis non recu : " +
                                                        explanation.slice(0,1983)
                                                }
                                            }
                                        );

                                    claimPanel.replaceChildren();

                                    claimPanel.append(
                                        element(
                                            "p",
                                            "Reclamation #" +
                                            response.id +
                                            " enregistree."
                                        )
                                    );

                                    message(
                                        "Le vendeur a ete informe."
                                    );

                                } finally {
                                    claimBusy = false;
                                }
                            }),

                            button("Fermer",async()=>{

                                if(!claimBusy){
                                    claimPanel.replaceChildren();
                                }

                            })
                        );

                    } finally {
                        claimLoading = false;
                    }

                }),
                claimPanel
            );
        }

        if (row.status === "shipped") {
            node.append(button("Confirmer la reception",async () => {
                if (!confirm("Avez-vous recu ce colis ?")) return;

                await api.request(
                    "/api/v3/shipments/" + row.id + "/confirm-delivery",
                    {method:"POST"}
                );

                /* SUNUSHOP_REVIEW_REFRESH_G9 */
                if(api.connected() && !$("orders").hidden){
                    await Promise.all([
                        loadOrders(),
                        loadClientShipments()
                    ]);
                }
            }));
        }

        panel.append(node);
    }
}

window.addEventListener("session-expired", () => {
    deliveryQuote = null;
    deliveryRequest = null;
    document.getElementById("delivery-panel").replaceChildren();
    document.getElementById("shipment-panel").replaceChildren();
});


/* SUNUSHOP_DELIVERY_25D */

function delivery25Status(status) {
    return ({
        pending: "En attente",
        preparing: "En preparation",
        shipped: "Expedie",
        delivered: "Livre",
        cancelled: "Annule"
    })[status] || status;
}

function delivery25Date(timestamp) {
    const value = Number(timestamp);

    if (!Number.isFinite(value) || value <= 0) {
        return "-";
    }

    return new Date(
        value * 1000
    ).toLocaleDateString("fr-FR");
}

function delivery25Deadline(row) {
    const created = Number(row.created_at);
    const days = Number(row.max_days);

    if (!Number.isFinite(created) ||
        !Number.isFinite(days) ||
        created <= 0 || days < 1) {
        return null;
    }

    return created + days * 86400;
}

function delivery25Late(row) {
    const deadline = delivery25Deadline(row);

    return deadline !== null &&
        ["pending","preparing","shipped"].includes(row.status) &&
        Date.now() / 1000 > deadline;
}

/* SUNUSHOP_DELIVERY_25G */
function pickup25Label(s){return ({pending:"En attente",preparing:"En preparation",ready:"Pret a retirer",collected:"Remis",confirmed:"Reception confirmee",cancelled:"Annule"})[s]||s;}


/* SUNUSHOP_PROMOTIONS_27E */
