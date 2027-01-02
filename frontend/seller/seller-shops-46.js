/* SUNUSHOP_SELLER_SHOPS_46 */

(() => {

    "use strict";

    const icons = {

        shop: `
            <path d="M3 9l2-6h14l2 6"/>
            <path d="M3 9h18v3"/>
            <path d="M5 12v9h14v-9"/>
            <path d="M10 21v-6h4v6"/>
        `,

        plus: `
            <path d="M12 5v14"/>
            <path d="M5 12h14"/>
        `,

        image: `
            <rect x="3" y="3" width="18" height="18" rx="3"/>
            <circle cx="8" cy="8" r="2"/>
            <path d="m3 17 6-6 4 4 3-3 5 5"/>
        `,

        arrow: `
            <path d="m9 18 6-6-6-6"/>
        `

    };

    function icon(name) {

        const svg = document.createElementNS(
            "http://www.w3.org/2000/svg",
            "svg"
        );

        svg.setAttribute("viewBox","0 0 24 24");
        svg.setAttribute("fill","none");
        svg.setAttribute("stroke","currentColor");
        svg.setAttribute("stroke-width","1.7");
        svg.setAttribute("stroke-linecap","round");
        svg.setAttribute("stroke-linejoin","round");
        svg.setAttribute("aria-hidden","true");

        svg.innerHTML = icons[name];

        return svg;

    }

    function createDetails(title, symbol) {

        const details = document.createElement("details");

        details.className = "sunu-shop-details-46";

        const summary = document.createElement("summary");

        const label = document.createElement("span");

        label.textContent = title;

        summary.append(
            icon(symbol),
            label,
            icon("arrow")
        );

        details.append(summary);

        return details;

    }

    function initialize() {

        const page = document.getElementById("shops");

        const form = document.getElementById("shop-form");

        const list = document.getElementById("shop-list");

        if (!page || !form || !list) return;

        if (page.classList.contains(
            "sunu-shops-modern-46"
        )) return;

        page.classList.add("sunu-shops-modern-46");

        const header = document.createElement("div");

        header.className = "sunu-shops-header-46";

        const title = document.createElement("h1");

        title.textContent = "Ma boutique";

        const create = document.createElement("button");

        create.type = "button";

        create.className = "sunu-shop-create-46";

        create.setAttribute("aria-controls","shop-form");

        create.setAttribute("aria-expanded","false");

        const label = document.createElement("span");

        label.textContent = "Créer une boutique";

        create.append(icon("plus"),label);

        header.append(title,create);

        page.prepend(header);

        form.hidden = true;

        create.addEventListener("click",() => {

            form.hidden = !form.hidden;

            create.setAttribute(
                "aria-expanded",
                String(!form.hidden)
            );

            if (!form.hidden) {

                form.querySelector("input")?.focus();

            }

        });

        function decorate() {

            for (const card of list.querySelectorAll(
                ":scope > .card"
            )) {

                if (card.dataset.shopModern46) continue;

                const personalization = card.querySelector(
                    ".shop-personalization"
                );

                const preview = personalization?.querySelector(
                    ".shop-brand-preview"
                );

                const heading = card.querySelector("h3");

                if (!personalization || !preview || !heading) {
                    continue;
                }

                const originalChildren = [...card.children];

                const originalPersonalization = [
                    ...personalization.children
                ];

                card.dataset.shopModern46 = "1";

                card.classList.add("sunu-shop-card-46");

                const branding = document.createElement("div");

                branding.className = "sunu-shop-branding-46";

                preview.classList.add(
                    "sunu-shop-preview-46"
                );

                if (!preview.querySelector(".shop-banner")) {

                    const placeholder =
                        document.createElement("div");

                    placeholder.className =
                        "sunu-shop-banner-placeholder-46";

                    placeholder.append(icon("shop"));

                    preview.prepend(placeholder);

                }

                if (!preview.querySelector(".shop-logo")) {

                    const placeholder =
                        document.createElement("div");

                    placeholder.className =
                        "sunu-shop-logo-placeholder-46";

                    placeholder.append(icon("shop"));

                    preview.append(placeholder);

                }

                branding.append(preview);

                const information = document.createElement("div");

                information.className =
                    "sunu-shop-information-46";

                information.append(heading);

                for (const child of originalChildren) {

                    if (child.tagName !== "P") continue;

                    if (child.textContent.startsWith("Statut :")) {

                        child.classList.add(
                            "sunu-shop-status-46"
                        );

                    }

                    if (child.textContent.startsWith("Identifiant :")) {

                        child.classList.add(
                            "sunu-shop-id-46"
                        );

                    }

                    information.append(child);

                }

                const images = createDetails(
                    "Personnaliser les images",
                    "image"
                );

                for (const child of originalPersonalization) {

                    if (child === preview) continue;

                    if (child.querySelector('input[type="file"]')) {

                        images.append(child);

                    }

                }

                const delivery = createDetails(
                    "Options de livraison",
                    "shop"
                );

                for (const child of originalChildren) {

                    if (
                        child === heading ||
                        child === personalization ||
                        child.tagName === "P"
                    ) continue;

                    delivery.append(child);

                }


    /* SUNUSHOP_PUBLIC_SHOP_LINK_46 */

    const publicIdText = information.querySelector(
        ".sunu-shop-id-46"
    )?.textContent || "";

    const publicIdMatch = publicIdText.match(
        /^Identifiant\s*:\s*([1-9]\d*)\s*$/
    );

    if (publicIdMatch) {

        const publicLink = document.createElement("a");

        publicLink.className = "sunu-shop-public-link-46";

        publicLink.href =
            "/client/shop.html?shop=" +
            encodeURIComponent(publicIdMatch[1]);

        publicLink.target = "_blank";

        publicLink.rel = "noopener noreferrer";

        const publicIcon = document.createElementNS(
            "http://www.w3.org/2000/svg",
            "svg"
        );

        publicIcon.setAttribute("viewBox","0 0 24 24");
        publicIcon.setAttribute("fill","none");
        publicIcon.setAttribute("stroke","currentColor");
        publicIcon.setAttribute("stroke-width","1.7");
        publicIcon.setAttribute("stroke-linecap","round");
        publicIcon.setAttribute("stroke-linejoin","round");
        publicIcon.setAttribute("aria-hidden","true");

        publicIcon.innerHTML =
            '<path d="M13 5h6v6"/>' +
            '<path d="m19 5-9 9"/>' +
            '<path d="M19 13v6H5V5h6"/>';

        const publicLabel = document.createElement("span");

        publicLabel.textContent = "Voir ma boutique";

        publicLink.append(publicIcon,publicLabel);

        information.append(publicLink);

    }

personalization.append(images);

                card.prepend(branding,information);

                if (delivery.children.length > 1) {

                    card.append(delivery);

                }

            }

        }

        const observer = new MutationObserver(decorate);

        observer.observe(list,{
            childList:true
        });

        decorate();

    }

    if (document.readyState === "loading") {

        document.addEventListener(
            "DOMContentLoaded",
            initialize,
            {once:true}
        );

    } else {

        initialize();

    }

})();
