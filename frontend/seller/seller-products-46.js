"use strict";

(() => {

    const section = document.getElementById("products");
    const form = document.getElementById("product-form");
    const list = document.getElementById("product-list");
    const workspace = document.getElementById("workspace");

    if (!section || !form || !list || !workspace) return;

    if (section.dataset.productsModern46 === "true") return;

    section.dataset.productsModern46 = "true";
    section.classList.add("sunu-products-modern-46");

    const icons = {
        plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
        search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/></svg>',
        box: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><path d="m12 3 9 5-9 5-9-5 9-5ZM3 8v9l9 5 9-5V8M12 13v9"/></svg>'
    };

    const header = document.createElement("div");
    header.className = "sunu-products-header-46";

    const title = document.createElement("h1");
    title.textContent = "Mes produits";

    const create = document.createElement("button");
    create.type = "button";
    create.className = "sunu-products-create-46";
    create.innerHTML = icons.plus + "<span>Ajouter un produit</span>";
    create.setAttribute("aria-controls", "product-form");
    create.setAttribute("aria-expanded", "false");

    header.append(title, create);

    const searchBox = document.createElement("div");
    searchBox.className = "sunu-products-search-46";

    const searchIcon = document.createElement("span");
    searchIcon.innerHTML = icons.search;

    const search = document.createElement("input");
    search.type = "search";
    search.placeholder = "Rechercher un produit";
    search.setAttribute("aria-label", "Rechercher un produit");
    search.autocomplete = "off";

    searchBox.append(searchIcon, search);

    const counter = document.createElement("p");
    counter.className = "sunu-products-count-46";
    counter.setAttribute("aria-live", "polite");

    const noResults = document.createElement("p");
    noResults.className = "sunu-products-empty-46";
    noResults.textContent = "Aucun produit ne correspond a votre recherche.";
    noResults.hidden = true;

    section.prepend(header);
    form.before(searchBox);
    list.before(counter);
    list.after(noResults);


    /* SUNUSHOP_PRODUCT_FILTERS_GROUP1 */

    const filters = document.createElement("div");
    filters.className = "sunu-product-filters-46";
    filters.setAttribute("role", "group");
    filters.setAttribute("aria-label", "Filtres produits");

    let activeFilter = "all";

    const filterDefinitions = [
        ["all", "Tous"],
        ["available", "En stock"],
        ["out", "Rupture de stock"]
    ];

    function updateFilterButtons() {

        for (const button of filters.querySelectorAll("button")) {

            if (!button.dataset.productFilter) continue;

            const selected =
                button.dataset.productFilter === activeFilter;

            button.classList.toggle(
                "sunu-filter-selected-46",
                selected
            );

            button.setAttribute(
                "aria-pressed",
                String(selected)
            );
        }
    }

    for (const [value, label] of filterDefinitions) {

        const button = document.createElement("button");

        button.type = "button";
        button.dataset.productFilter = value;
        button.textContent = label;

        button.addEventListener("click", () => {

            activeFilter = value;
            updateFilterButtons();
            refresh();

        });

        filters.append(button);
    }

    const resetFilters = document.createElement("button");

    resetFilters.type = "button";
    resetFilters.className = "sunu-product-reset-46";
    resetFilters.textContent = "Reinitialiser";

    resetFilters.addEventListener("click", () => {

        search.value = "";
        activeFilter = "all";
        updateFilterButtons();
        refresh();

    });

    filters.append(resetFilters);

    searchBox.after(filters);

    updateFilterButtons();

    function productStock(card) {

        const paragraph = Array.from(
            card.querySelectorAll(":scope > p")
        ).find(node =>
            /^Stock\s*:/i.test(node.textContent.trim())
        );

        if (!paragraph) return null;

        const match = paragraph.textContent.match(
            /Stock\s*:\s*(\d+)/i
        );

        return match ? Number(match[1]) : null;
    }

    form.hidden = true;

    function setForm(open) {

        form.hidden = !open;

        create.setAttribute(
            "aria-expanded",
            String(open)
        );

        create.querySelector("span").textContent =
            open ? "Fermer le formulaire" : "Ajouter un produit";

    }

    create.addEventListener("click", () => {

        const open = form.hidden;

        setForm(open);

        if (open) {
            form.querySelector('input[name="name"]')?.focus();
        }

    });


    /* SUNUSHOP_PRODUCT_MANAGEMENT_GROUP2 */

    form.classList.add("sunu-product-form-group2");

    const formTitle = document.createElement("h2");
    formTitle.className = "sunu-product-form-title-46";
    formTitle.textContent = "Nouveau produit";

    form.prepend(formTitle);

    const currencyField = form.querySelector(
        '[name="currency"]'
    );

    const priceField = form.querySelector(
        '[name="price"]'
    );

    const stockField = form.querySelector(
        '[name="stock"]'
    );

    const priceHint = document.createElement("small");
    priceHint.className = "sunu-product-price-hint-46";

    if (priceField && currencyField) {

        priceField.after(priceHint);

        function updatePriceRules() {

            const euro = currencyField.value === "EUR";

            priceField.min = euro ? "0.01" : "1";
            priceField.step = euro ? "0.01" : "1";

            priceHint.textContent = euro
                ? "Prix en euros, deux decimales maximum."
                : "Prix en FCFA, sans decimales.";

        }

        currencyField.addEventListener(
            "change",
            updatePriceRules
        );

        form.addEventListener("reset", () => {
            queueMicrotask(updatePriceRules);
        });

        updatePriceRules();
    }

    if (stockField) {

        stockField.min = "0";
        stockField.max = "100000";
        stockField.step = "1";

    }

    const managementIcons = {

        edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 5 4 4M4 20l4-1L20 7l-4-4L4 15z"/></svg>',

        photo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8" cy="8" r="2"/><path d="m3 17 6-5 4 4 4-5 4 5"/></svg>',

        archive: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="5" rx="1"/><path d="M5 8v13h14V8M9 12h6"/></svg>'

    };

    function decorateManagement(card) {

        const actions = card.querySelector(
            ":scope > .actions"
        );

        if (!actions) return;

        for (const button of actions.querySelectorAll("button")) {

            if (button.dataset.managementGroup2) continue;

            const label = button.textContent.trim();

            let kind = "";

            if (label === "Modifier") kind = "edit";

            if (label === "Ajouter des photos") kind = "photo";

            if (label === "Archiver") kind = "archive";

            if (!kind) continue;

            button.dataset.managementGroup2 = kind;

            const icon = document.createElement("span");
            icon.className = "sunu-management-icon-46";
            icon.innerHTML = managementIcons[kind];

            button.prepend(icon);

            button.classList.add(
                "sunu-management-" + kind + "-46"
            );

        }

        const editButton = actions.querySelector(
            '[data-management-group2="edit"]'
        );

        const editor = Array.from(card.children).find(
            child =>
                child.tagName === "DIV" &&
                child.querySelector("textarea") &&
                child.querySelector('input[type="number"]')
        );

        if (editor) {

            editor.classList.add(
                "sunu-product-editor-46"
            );

            if (editButton) {

                editButton.setAttribute(
                    "aria-expanded",
                    String(!editor.hidden)
                );

                new MutationObserver(() => {

                    editButton.setAttribute(
                        "aria-expanded",
                        String(!editor.hidden)
                    );

                }).observe(editor,{
                    attributes:true,
                    attributeFilter:["hidden"]
                });

            }

        }

    }


    /* SUNUSHOP_PHOTOS_GROUP3 */

    const photoIcon46 = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8" cy="8" r="2"/><path d="m3 17 6-5 4 4 4-5 4 5"/></svg>';

    const trashIcon46 = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7"/></svg>';

    function addPhotoIcon46(button, icon) {

        if (!button || button.dataset.photoIcon46) return;

        button.dataset.photoIcon46 = "true";

        const span = document.createElement("span");

        span.className = "sunu-photo-icon-46";
        span.innerHTML = icon;

        button.prepend(span);
    }

    const photoSection46 = document.getElementById(
        "product-photo-section"
    );

    const preview46 = document.getElementById(
        "product-photo-preview"
    );

    if (photoSection46) {

        photoSection46.classList.add(
            "sunu-photo-section-46"
        );

        const legend = photoSection46.querySelector("legend");

        if (legend) {

            const icon = document.createElement("span");

            icon.className = "sunu-photo-icon-46";
            icon.innerHTML = photoIcon46;

            legend.prepend(icon);
        }
    }

    if (preview46) {

        function decoratePreview46() {

            for (const button of preview46.querySelectorAll("button")) {

                addPhotoIcon46(button, trashIcon46);
            }
        }

        new MutationObserver(decoratePreview46).observe(
            preview46,
            {childList:true}
        );

        decoratePreview46();
    }

    function decoratePhotos46(card) {

        if (card.dataset.photosGroup3) return;

        card.dataset.photosGroup3 = "true";

        const panel = card.querySelector(
            ".private-image-panel"
        );

        if (panel) {

            panel.classList.add("sunu-gallery-46");

            const gallery = panel.querySelector(
                ".private-image-grid"
            );

            const manage = panel.querySelector(
                ":scope > button"
            );

            addPhotoIcon46(manage, photoIcon46);

            if (gallery) {

                gallery.setAttribute("aria-live","polite");

                const counter = document.createElement("p");

                counter.className = "sunu-gallery-count-46";
                counter.hidden = true;

                gallery.before(counter);

                function updateGallery46() {

                    const items = gallery.querySelectorAll(
                        ":scope > div"
                    );

                    counter.hidden = !gallery.children.length;

                    counter.textContent =
                        items.length + " / 5 photos";

                    for (const item of items) {

                        item.classList.add(
                            "sunu-gallery-item-46"
                        );

                        addPhotoIcon46(
                            item.querySelector("button"),
                            trashIcon46
                        );
                    }
                }

                new MutationObserver(updateGallery46).observe(
                    gallery,
                    {
                        childList:true,
                        subtree:true
                    }
                );

                updateGallery46();
            }
        }

        const input = card.querySelector(
            ':scope > div > input[type="file"]'
        );

        if (!input) return;

        const upload = input.parentElement;

        upload.classList.add("sunu-photo-upload-46");

        const status = document.createElement("p");

        status.className = "sunu-upload-status-46";
        status.setAttribute("role","status");

        input.after(status);

        const send = upload.querySelector("button");

        addPhotoIcon46(send, photoIcon46);

        function validateSelection46() {

            const files = Array.from(input.files || []);

            if (!files.length) {

                status.textContent = "Aucune photo selectionnee.";
                return false;
            }

            if (files.length > 5) {

                status.textContent = "Maximum 5 photos.";
                return false;
            }

            for (const file of files) {

                if (!["image/jpeg","image/png","image/webp"]
                    .includes(file.type)) {

                    status.textContent =
                        "Format non autorise : JPEG, PNG ou WebP.";

                    return false;
                }

                if (file.size === 0 || file.size > 5*1024*1024) {

                    status.textContent =
                        "Photo vide ou superieure a 5 Mo.";

                    return false;
                }
            }

            status.textContent =
                files.length + " photo(s) selectionnee(s)";

            return true;
        }

        input.addEventListener(
            "change",
            validateSelection46
        );

        if (send) {

            send.addEventListener("click", event => {

                if (!validateSelection46()) {

                    event.preventDefault();
                    event.stopImmediatePropagation();
                }

            },true);
        }

        validateSelection46();
    }


    /* SUNUSHOP_PROMOTIONS_GROUP4 */

    const promotionIcon46 = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3h8l10 10-8 8L3 11z"/><circle cx="7.5" cy="7.5" r="1.5"/></svg>';

    const promotionPlus46 = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';

    function decoratePromotions46() {

        const panel = document.querySelector(
            "#products .sunu-promo-panel"
        );

        if (!panel) return;

        panel.classList.add("sunu-promotions-modern-46");

        const title = panel.querySelector(":scope > h2");

        if (title && !title.dataset.promotionTitle46) {

            title.dataset.promotionTitle46 = "true";

            const icon = document.createElement("span");

            icon.className = "sunu-promotion-icon-46";
            icon.innerHTML = promotionIcon46;

            title.prepend(icon);
        }

        for (const card of panel.querySelectorAll(".sunu-promo-card")) {

            if (card.dataset.promotionCard46) continue;

            card.dataset.promotionCard46 = "true";

            const heading = card.querySelector("h3");

            if (heading) {

                const icon = document.createElement("span");

                icon.className = "sunu-promotion-icon-46";
                icon.innerHTML = promotionIcon46;

                heading.prepend(icon);
            }
        }

        for (const form of panel.querySelectorAll("form")) {

            if (form.dataset.promotionForm46) continue;

            form.dataset.promotionForm46 = "true";

            form.classList.add("sunu-promotion-form-46");

            const toggle = document.createElement("button");

            toggle.type = "button";
            toggle.className = "sunu-promotion-create-46";

            toggle.innerHTML =
                promotionPlus46 +
                "<span>Creer une promotion</span>";

            toggle.setAttribute("aria-expanded","false");

            form.hidden = true;

            form.before(toggle);

            toggle.addEventListener("click",()=>{

                form.hidden = !form.hidden;

                toggle.setAttribute(
                    "aria-expanded",
                    String(!form.hidden)
                );

                toggle.querySelector("span").textContent =
                    form.hidden
                        ? "Creer une promotion"
                        : "Fermer le formulaire";

                if (!form.hidden) {

                    form.querySelector(
                        "input,select,textarea"
                    )?.focus();
                }
            });
        }
    }

    const promotionObserver46 = new MutationObserver(
        decoratePromotions46
    );

    promotionObserver46.observe(
        document.getElementById("products"),
        {
            childList:true,
            subtree:true
        }
    );

    decoratePromotions46();

    function normalize(value) {

        return String(value || "")
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .toLocaleLowerCase("fr")
            .trim();

    }

    function cards() {

        return Array.from(list.children)
            .filter(node => node.matches("article.card"));

    }

    function decorate(card) {

        if (card.dataset.productModern46 === "true") return;

        card.dataset.productModern46 = "true";
        card.classList.add("sunu-product-card-46");

        const heading = card.querySelector(":scope > h3");

        if (heading) {

            const icon = document.createElement("span");
            icon.className = "sunu-product-icon-46";
            icon.innerHTML = icons.box;

            heading.prepend(icon);

        }

        for (const paragraph of card.querySelectorAll(":scope > p")) {

            const text = paragraph.textContent.trim();

            if (text.startsWith("Statut :")) {
                paragraph.classList.add("sunu-product-status-46");
            }

            if (text.startsWith("Stock :")) {
                paragraph.classList.add("sunu-product-stock-46");
            }

            if (paragraph.classList.contains("metric")) {
                paragraph.classList.add("sunu-product-price-46");
            }

        }

    }

    function refresh() {

        const products = cards();
        const query = normalize(search.value);

        let visible = 0;

        for (const card of products) {

            decorate(card);
            decoratePhotos46(card);

            if (!card.dataset.managementDecorated46) {

                decorateManagement(card);

                card.dataset.managementDecorated46 = "true";

            }

            const heading = card.querySelector(":scope > h3");
            const nameMatches = normalize(heading?.textContent)
                .includes(query);

            const stock = productStock(card);

            const stockMatches =
                activeFilter === "all" ||
                (activeFilter === "available" &&
                    stock !== null && stock > 0) ||
                (activeFilter === "out" && stock === 0);

            const matches = nameMatches && stockMatches;

            card.classList.toggle(
                "sunu-product-filtered-46",
                !matches
            );

            if (matches) visible++;

        }

        counter.textContent =
            visible + " / " + products.length + " produit(s)";

        noResults.hidden = !(
            products.length > 0 && visible === 0
        );

    }

    search.addEventListener("input", refresh);

    const observer = new MutationObserver(refresh);

    observer.observe(list, {
        childList: true
    });

    function resetInterface() {

        search.value = "";
        activeFilter = "all";
        updateFilterButtons();
        setForm(false);
        refresh();

    }

    window.addEventListener(
        "seller-session-expired",
        resetInterface
    );

    new MutationObserver(() => {

        if (workspace.hidden) resetInterface();

    }).observe(workspace, {
        attributes: true,
        attributeFilter: ["hidden"]
    });

    refresh();

})();