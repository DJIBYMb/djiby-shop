/* SUNUSHOP_SELLER_NAVIGATION_46 */

"use strict";

(() => {

    const icons = {

        dashboard: `
            <rect x="3" y="3" width="7" height="7" rx="1.5"/>
            <rect x="14" y="3" width="7" height="7" rx="1.5"/>
            <rect x="3" y="14" width="7" height="7" rx="1.5"/>
            <rect x="14" y="14" width="7" height="7" rx="1.5"/>
        `,

        shops: `
            <path d="M3 9l2-6h14l2 6"/>
            <path d="M3 9v2a3 3 0 0 0 6 0
                     a3 3 0 0 0 6 0
                     a3 3 0 0 0 6 0V9"/>
            <path d="M5 14v7h14v-7"/>
            <path d="M10 21v-6h4v6"/>
            <path d="M3 9h18"/>
        `,

        products: `
            <path d="M3 7l9-4 9 4v10l-9 4-9-4z"/>
            <path d="M3 7l9 4 9-4"/>
            <path d="M12 11v10"/>
            <path d="M7.5 5l9 4"/>
        `,

        account: `
            <circle cx="12" cy="7" r="4"/>
            <path d="M4 21v-2a8 8 0 0 1 16 0v2"/>
        `

    };

    const destinations = [

        ["dashboard", "Tableau de bord"],

        ["shops", "Ma boutique"],

        ["products", "Mes produits"],

        ["account", "Mon compte"]

    ];

    function createIcon(name) {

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

        svg.classList.add("sunu-seller-icon-46");

        svg.innerHTML = icons[name];

        return svg;

    }

    function createNavigation() {

        const navigation = document.createElement("nav");

        navigation.id = "sunu-seller-navigation-46";

        navigation.className = "sunu-seller-navigation-46";

        navigation.setAttribute(
            "aria-label",
            "Navigation principale vendeur"
        );

        for (const [destination, label] of destinations) {

            const button = document.createElement("button");

            button.type = "button";

            button.dataset.sellerDestination = destination;

            button.className = "sunu-seller-nav-button-46";

            const text = document.createElement("span");

            text.textContent = label;

            button.append(createIcon(destination), text);

            navigation.append(button);

        }

        return navigation;

    }

    function synchronize(navigation, destination) {

        for (const button of navigation.querySelectorAll(
            "[data-seller-destination]"
        )) {

            const active =
                button.dataset.sellerDestination === destination;

            button.classList.toggle(
                "sunu-seller-selected-46",
                active
            );

            if (active) {

                button.setAttribute("aria-current", "page");

            } else {

                button.removeAttribute("aria-current");

            }

        }

    }

    window.SunuSellerNavigation46 = Object.freeze({

        createNavigation,

        synchronize

    });

})();

/* SUNUSHOP_SELLER_NAVIGATION_ACTIVATION_46 */

(() => {

    "use strict";

    function initialize() {

        const workspace = document.getElementById("workspace");

        const main = workspace?.querySelector("main");

        const sidebar = workspace?.querySelector("aside");

        const sellerName = document.getElementById("seller-name");

        const logout = document.getElementById("logout");

        if (!workspace || !main || !sidebar ||
            !sellerName || !logout ||
            !window.SunuSellerNavigation46) {

            console.error("Navigation vendeur : structure incomplete");

            return;

        }

        if (document.getElementById("sunu-seller-navigation-46")) {
            return;
        }

        const primaryPages = new Set([
            "dashboard",
            "shops",
            "products",
            "account"
        ]);

        const account = document.createElement("section");

        account.id = "account";

        account.className = "page sunu-seller-account-46";

        account.hidden = true;

        const title = document.createElement("h1");

        title.textContent = "Mon compte";

        const identity = document.createElement("div");

        identity.className = "sunu-seller-identity-46";

        const name = document.createElement("strong");

        name.textContent = sellerName.textContent;

        const role = document.createElement("span");

        role.textContent = "Espace vendeur SunuShop";

        identity.append(name, role);

        const menu = document.createElement("div");

        menu.className = "sunu-seller-account-menu-46";

        const originalControls = [
            ...sidebar.querySelectorAll("button[data-page]")
        ];

        for (const control of originalControls) {

            if (primaryPages.has(control.dataset.page)) {
                continue;
            }

            control.classList.add("sunu-seller-account-row-46");

            menu.append(control);

        }

        const marketplace = sidebar.querySelector('a[href="/client/"]');

        if (marketplace) {

            marketplace.classList.add("sunu-seller-account-row-46");

            menu.append(marketplace);

        }

        const accountLogout = document.createElement("button");

        accountLogout.type = "button";

        accountLogout.className =
            "sunu-seller-account-row-46 sunu-seller-logout-46";

        accountLogout.textContent = "Se déconnecter";

        accountLogout.addEventListener("click", () => {

            if (!logout.disabled && !logout.hidden) {
                logout.click();
            }

        });

        account.append(title, identity, menu, accountLogout);

        main.append(account);

        const navigation =
            window.SunuSellerNavigation46.createNavigation();

        for (const control of navigation.querySelectorAll(
            "[data-seller-destination]"
        )) {

            control.dataset.page =
                control.dataset.sellerDestination;

        }

        navigation.hidden = true;

        workspace.append(navigation);

        sidebar.classList.add("sunu-seller-legacy-sidebar-46");

        document.body.classList.add("sunu-seller-layout-46");

        function synchronize() {

            const connected = !workspace.hidden;

            navigation.hidden = !connected;

            document.body.classList.toggle(
                "sunu-seller-connected-46",
                connected
            );

            if (name.textContent !== sellerName.textContent) {
                name.textContent = sellerName.textContent;
            }

            if (!connected) {

                window.SunuSellerNavigation46.synchronize(
                    navigation,
                    ""
                );

                return;

            }

            const current = main.querySelector(
                ".page:not([hidden])"
            );

            const destination = current?.id || "dashboard";

            window.SunuSellerNavigation46.synchronize(
                navigation,
                primaryPages.has(destination)
                    ? destination
                    : "account"
            );

        }

        navigation.addEventListener("click", event => {

            if (event.target.closest("[data-page]")) {
                window.scrollTo(0, 0);
            }

        });

        menu.addEventListener("click", event => {

            if (event.target.closest("[data-page]")) {
                window.scrollTo(0, 0);
            }

        });

        const observer = new MutationObserver(synchronize);

        observer.observe(workspace, {
            attributes: true,
            attributeFilter: ["hidden"]
        });

        observer.observe(main, {
            subtree: true,
            attributes: true,
            attributeFilter: ["hidden"]
        });

        observer.observe(sellerName, {
            childList: true,
            characterData: true,
            subtree: true
        });

        synchronize();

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
