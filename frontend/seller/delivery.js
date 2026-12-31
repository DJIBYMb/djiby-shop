"use strict";

function sellerDeliveryRates(shop) {
    const node = card("Tarifs de livraison");
    const fields = {};

    for (const name of ["country","currency"]) {
        const select = el("select");

        for (const value of name === "country"
            ? ["FR","SN"] : ["EUR","XOF"]) {
            const option = el("option",value);
            option.value = value;
            select.append(option);
        }

        fields[name] = select;
        node.append(select);
    }

    for (const [name,label,value] of [
        ["fee","Prix de livraison","0"],
        ["freeThreshold","Livraison gratuite a partir de",""],
        ["minDays","Delai minimum","1"],
        ["maxDays","Delai maximum","7"]
    ]) {
        const input = el("input");
        input.type = "number";
        input.min = "0";
        input.step = "any";
        input.value = value;
        node.append(el("p",label),input);
        fields[name] = input;
    }

    const result = el("div");

    node.append(button("Enregistrer le tarif",async () => {
        const currency = fields.currency.value;

        await api.request(
            "/api/v3/seller/shops/" + shop.id + "/delivery-rates",
            {
                method:"PUT",
                body:{
                    country:fields.country.value,
                    currency,
                    fee:minorUnits(fields.fee.value,currency),
                    freeThreshold:fields.freeThreshold.value
                        ? minorUnits(fields.freeThreshold.value,currency)
                        : null,
                    minDays:Number(fields.minDays.value),
                    maxDays:Number(fields.maxDays.value),
                    enabled:true
                }
            }
        );

        message("Tarif enregistre.");
    }));

    node.append(button("Afficher les tarifs",async () => {
        const rows = await api.request(
            "/api/v3/seller/shops/" + shop.id + "/delivery-rates"
        );

        result.replaceChildren();

        for (const row of rows) {
            result.append(el("p",
                row.country + " - " +
                money(row.fee,row.currency) +
                " - " + row.min_days + " a " +
                row.max_days + " jours"));
        }
    }));

    node.append(result);
    const settings=el("div"); node.append(settings);
    node.append(button("Configurer le retrait",async()=>{
        const url="/api/v3/seller/shops/"+shop.id+"/pickup";
        const data=await api.request(url); settings.replaceChildren();
        const enabled=el("input"); enabled.type="checkbox"; enabled.checked=Boolean(data.enabled);
        const label=el("label","Activer le retrait gratuit "); label.append(enabled); settings.append(label);
        const fields={};
        for(const [key,title,value] of [["address","Adresse",data.address],["openingHours","Horaires",data.opening_hours],["instructions","Instructions",data.instructions]]){
            const input=el("textarea");input.placeholder=title;input.value=value||"";fields[key]=input;settings.append(el("p",title),input);
        }
        settings.append(button("Enregistrer le retrait",async()=>{await api.request(url,{method:"PUT",body:{enabled:enabled.checked,address:fields.address.value,openingHours:fields.openingHours.value,instructions:fields.instructions.value}});alert("Parametres enregistres");}));
    }));
    return node;
}

async function loadSellerShipments() {
    const panel = document.getElementById("shipment-panel");
    panel.replaceChildren();

    const rows = await api.request("/api/v3/seller/shipments");

    const pickups=await api.request("/api/v3/seller/pickups");
    for(const p of pickups){
        const node=card("Retrait #"+p.id+" - "+p.shop_name);node.append(el("p",pickup25Label(p.status)));
        const url="/api/v3/seller/pickups/"+p.id+"/";
        for(const [status,action,title] of [["pending","prepare","Preparer"],["preparing","ready","Pret a retirer"]]) if(p.status===status) node.append(button(title,async()=>{await api.request(url+action,{method:"POST"});await loadSellerShipments();}));
        if(p.status==="ready"){const code=el("input");code.placeholder="Code a 6 chiffres";code.maxLength=6;node.append(code,button("Valider la remise",async()=>{await api.request(url+"collect",{method:"POST",body:{code:code.value}});await loadSellerShipments();}));}
        panel.append(node);
    }
    for (const row of rows) {
        if(row.is_pickup) continue;
        const node = card("Colis #" + row.id);

        node.append(
            el("p","Statut : " + delivery25Status(row.status)),
            el("p","Suivi : " + (row.tracking_number || "-"))
        );


        node.append(
            el("p",
                "Reception estimee avant le : " +
                delivery25Date(delivery25Deadline(row)))
        );

        if (delivery25Late(row)) {
            node.append(
                el("p","Attention : delai estime depasse")
            );
        }

        const detailsPanel = el("div");

        node.append(
            button("Details de livraison", async () => {
                const details = await api.request(
                    "/api/v3/seller/shipments/" + row.id
                );

                detailsPanel.replaceChildren();

                const address = details.address || {};

                detailsPanel.append(
                    el("h3","Destinataire"),
                    el("p",address.recipient || "-"),
                    el("p",address.phone || "-"),
                    el("p",
                        address.address_line ||
                        address.addressLine || "-"),
                    el("p",
                        address.postal_code ||
                        address.postalCode || ""),
                    el("p",address.city || "-"),
                    el("p",address.country || "-"),
                    el("p",
                        address.additional_info ||
                        address.additionalInfo || ""),
                    el("h3","Articles a preparer")
                );

                for (const item of details.items || []) {
                    detailsPanel.append(
                        el("p",
                            item.name + " x " + item.quantity)
                    );
                }

                detailsPanel.append(
                    el("h3","Historique")
                );

                for (const event of details.history || []) {
                    detailsPanel.append(
                        el("p",
                            delivery25Date(event.created_at) +
                            " - " +
                            delivery25Status(event.status))
                    );
                }
            }),
            detailsPanel
        );

        if (row.status === "pending") {
            node.append(button("Preparer le colis",async () => {
                await api.request(
                    "/api/v3/seller/shipments/" + row.id + "/status",
                    {method:"PATCH",body:{status:"preparing"}}
                );

                await loadSellerShipments();
            }));
        }

        if (row.status === "preparing") {
            const carrier = el("input");
            carrier.placeholder = "Transporteur";

            const tracking = el("input");
            tracking.placeholder = "Numero de suivi";

            node.append(carrier,tracking,
                button("Confirmer expedition",async () => {
                    await api.request(
                        "/api/v3/seller/shipments/" + row.id + "/status",
                        {
                            method:"PATCH",
                            body:{
                                status:"shipped",
                                carrier:carrier.value.trim(),
                                trackingNumber:tracking.value.trim()
                            }
                        }
                    );

                    await loadSellerShipments();
                }));
        }

        panel.append(node);
    }
}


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
function pickup25Label(s){return ({pending:"En attente",preparing:"En preparation",ready:"Pret a retirer",collected:"Remis",confirmed:"Reception confirmee",cancelled:"Annule"})[s]||s;}

