/* SUNUSHOP_SELLER_DASHBOARD_46 */

(() => {

    "use strict";

    const icons = {

        sales: `
            <path d="M3 3v18h18"/>
            <path d="m6 15 5-5 4 4 6-8"/>
            <path d="M16 6h5v5"/>
        `,

        wallet: `
            <rect x="3" y="5" width="18" height="15" rx="3"/>
            <path d="M3 9h18"/>
            <path d="M16 13h5v4h-5a2 2 0 0 1 0-4"/>
        `,

        shop: `
            <path d="M3 9l2-6h14l2 6"/>
            <path d="M3 9h18v3"/>
            <path d="M5 12v9h14v-9"/>
            <path d="M10 21v-6h4v6"/>
        `

    };

    function icon(name) {

        const svg = document.createElementNS(
            "http://www.w3.org/2000/svg",
            "svg"
        );

        svg.setAttribute("viewBox", "0 0 24 24");
        svg.setAttribute("fill", "none");
        svg.setAttribute("stroke", "currentColor");
        svg.setAttribute("stroke-width", "1.7");
        svg.setAttribute("stroke-linecap", "round");
        svg.setAttribute("stroke-linejoin", "round");
        svg.setAttribute("aria-hidden", "true");

        svg.innerHTML = icons[name];

        return svg;

    }

    function initialize() {

        const dashboard =
            document.getElementById("dashboard");

        const stats =
            document.getElementById("dashboard-stats");

        const sellerName =
            document.getElementById("seller-name");

        if (!dashboard || !stats || !sellerName) {
            return;
        }

        if (dashboard.classList.contains(
            "sunu-dashboard-modern-46"
        )) {
            return;
        }

        dashboard.classList.add(
            "sunu-dashboard-modern-46"
        );

        const welcome = document.createElement("div");

        welcome.className =
            "sunu-dashboard-welcome-46";

        const symbol = document.createElement("div");

        symbol.className =
            "sunu-dashboard-welcome-icon-46";

        symbol.append(icon("shop"));

        const content = document.createElement("div");

        const subtitle = document.createElement("span");

        subtitle.textContent = "Votre espace vendeur";

        const title = document.createElement("h1");

        const description = document.createElement("p");

        description.textContent =
            "Suivez votre activite commerciale.";

        content.append(subtitle, title, description);

        welcome.append(symbol, content);

        dashboard.prepend(welcome);

        function synchronizeIdentity() {

            const name = sellerName.textContent.trim();

            const value =
                !name || name === "Mon espace"
                    ? "Bienvenue"
                    : "Bienvenue, " + name;

            if (title.textContent !== value) {
                title.textContent = value;
            }

        }

        function decorateCards() {

            for (const card of stats.querySelectorAll(
                ":scope > .card"
            )) {

                if (card.dataset.dashboardDecorated46) {
                    continue;
                }

                const heading = card.querySelector("h3");

                if (!heading) {
                    continue;
                }

                const label = heading.textContent.trim();

                const type =
                    /^Solde/i.test(label)
                        ? "wallet"
                        : "sales";

                const symbol = document.createElement("span");

                symbol.className =
                    "sunu-dashboard-card-icon-46";

                symbol.append(icon(type));

                card.classList.add(
                    "sunu-dashboard-card-46"
                );

                card.dataset.dashboardType46 = type;

                card.dataset.dashboardDecorated46 = "1";

                heading.prepend(symbol);

            }

        }

        const identityObserver =
            new MutationObserver(synchronizeIdentity);

        identityObserver.observe(sellerName, {
            childList: true,
            characterData: true,
            subtree: true
        });

        const statsObserver =
            new MutationObserver(decorateCards);

        statsObserver.observe(stats, {
            childList: true
        });

        synchronizeIdentity();

        decorateCards();

    }

    if (document.readyState === "loading") {

        document.addEventListener(
            "DOMContentLoaded",
            initialize,
            {once: true}
        );

    } else {

        initialize();

    }

})();
