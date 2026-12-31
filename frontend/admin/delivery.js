"use strict";

async function loadAdminShipments() {
    const current = generation;
    const panel = document.getElementById("shipment-panel");

    panel.replaceChildren();

    const filter = el("select");
    const results = el("div");
    const summary = el("div");

    for (const [value,label] of [
        ["all","Tous les colis"],
        ["pending","En attente"],
        ["preparing","En preparation"],
        ["shipped","Expedies"],
        ["delivered","Livres"],
        ["cancelled","Annules"],
        ["late","Delai estime depasse"]
    ]) {
        const option = el("option",label);
        option.value = value;
        filter.append(option);
    }

    panel.append(
        el("h3","Gestion des livraisons"),
        filter,
        summary,
        results
    );

    const rows = [];
    let before = null;
    let busy = false;

    function render() {
        results.replaceChildren();
        summary.replaceChildren();

        const filtered = rows.filter(row => {
            if (filter.value === "all") return true;
            if (filter.value === "late") {
                return delivery25Late(row);
            }
            return row.status === filter.value;
        });

        summary.append(
            el("p","Colis charges : " + rows.length),
            el("p","Resultats : " + filtered.length),
            el("p","Delais depasses : " +
                rows.filter(delivery25Late).length)
        );

        for (const row of filtered) {
            const node = card("Expedition #" + row.id);

            node.append(
                el("p","Commande : " + row.order_id),
                el("p","Boutique : " + row.shop_name),
                el("p","Statut : " +
                    delivery25Status(row.status)),
                el("p","Transporteur : " +
                    (row.carrier || "-")),
                el("p","Suivi : " +
                    (row.tracking_number || "-")),
                el("p","Livraison : " +
                    money(row.shipping_fee,row.currency)),
                el("p","Date limite estimee : " +
                    delivery25Date(delivery25Deadline(row)))
            );

            if (delivery25Late(row)) {
                node.append(
                    el("p","Attention : delai depasse")
                );
            }

            results.append(node);
        }

        if (!filtered.length) {
            results.append(el("p","Aucun colis correspondant."));
        }
    }

    async function loadMore() {
        if (busy) return;

        busy = true;

        try {
            const data = await api.request(
                "/api/v3/admin/shipments?limit=100" +
                (before ? "&before=" + before : "")
            );

            if (current !== generation) return;

            rows.push(...(data.shipments || []));
            before = data.nextBefore || null;

            more.hidden = !before;

            render();
        } finally {
            busy = false;
        }
    }

    const more = button("Charger plus de colis",loadMore);

    more.hidden = true;

    panel.append(more);

    filter.addEventListener("change",render);

    await loadMore();
    const pickups=el("div");panel.append(el("h3","Retraits en boutique"),pickups);
    let cursor=null;
    const morePickup=button("Charger les retraits",async()=>{
        const data=await api.request("/api/v3/admin/pickups"+(cursor?"?before="+cursor:""));
        if(current!==generation)return;
        for(const p of data.pickups){const node=el("div");node.append(el("p","Retrait #"+p.id+" - "+p.shop_name+" - "+pickup25Label(p.status)));for(const h of p.history)node.append(el("p",pickup25Label(h.status)+" - "+delivery25Date(h.created_at)));pickups.append(node);}
        cursor=data.nextBefore;morePickup.hidden=!cursor;
    });panel.append(morePickup);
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

