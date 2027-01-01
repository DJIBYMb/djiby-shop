(function(){

    "use strict";

    const get=id=>document.getElementById(id);

    const search=get("sunu-filter-search");
    const category=get("sunu-filter-category");
    const currency=get("sunu-filter-currency");
    const sort=get("sunu-filter-sort");
    const stock=get("sunu-filter-stock");
    const promo=get("sunu-filter-promo");
    const count=get("sunu-filter-count");
    const container=get("catalog-products");

    if(!container || !search || !category) return;

    let version=0;

    function promotionActive(product){

        const offer=product.promotion;

        return Boolean(
            offer &&
            offer.finalPrice!=null &&
            Number.isFinite(Number(offer.finalPrice)) &&
            Number(offer.finalPrice)>=0 &&
            Number(offer.finalPrice)<Number(product.price) &&
            Number(offer.endsAt)>Date.now()/1000
        );

    }

    function price(product){

        return promotionActive(product)
            ? Number(product.promotion.finalPrice)
            : Number(product.price);

    }

    async function apply(){

        const current=++version;

        count.textContent="Chargement des produits...";

        try{

            const result=await api.request("/api/v2/search");

            if(current!==version) return;

            if(!Array.isArray(result)){
                throw new Error("Catalogue indisponible.");
            }

            const previousCategory=category.value;

            const categories=[...new Set(
                result.map(item=>item.category)
                    .filter(value=>
                        typeof value==="string" && value
                    )
            )].sort();

            category.replaceChildren(
                new Option("Toutes les catégories","")
            );

            for(const value of categories){

                category.append(new Option(value,value));

            }

            if(categories.includes(previousCategory)){
                category.value=previousCategory;
            }

            const query=search.value.trim().toLowerCase();

            const rows=result.filter(product=>{

                const text=[
                    product.name,
                    product.description,
                    product.shop_name
                ].join(" ").toLowerCase();

                return (!query || text.includes(query)) &&
                    (!category.value ||
                        product.category===category.value) &&
                    (!currency.value ||
                        product.currency===currency.value) &&
                    (!stock.checked ||
                        Number(product.stock)>0) &&
                    (!promo.checked ||
                        promotionActive(product));

            });

            if(sort.value==="new"){

                rows.sort((a,b)=>Number(b.id)-Number(a.id));

            }else if(sort.value==="name"){

                rows.sort((a,b)=>
                    String(a.name).localeCompare(
                        String(b.name),"fr"
                    )
                );

            }else if(["asc","desc"].includes(sort.value)){

                const direction=sort.value==="asc"?1:-1;

                rows.sort((a,b)=>{

                    const group=String(a.currency)
                        .localeCompare(String(b.currency));

                    if(group!==0) return group;

                    return direction*(price(a)-price(b));

                });

            }

            container.replaceChildren();

            for(const product of rows){

                container.append(productCard(product));

            }

            count.textContent=rows.length+" produit(s)";

            if(!currency.value &&
               ["asc","desc"].includes(sort.value)){

                count.textContent+=
                    " — Prix classés par devise.";

            }

            if(!rows.length){

                const empty=document.createElement("p");

                empty.textContent=
                    "Aucun produit correspondant.";

                container.append(empty);

            }

        }catch(error){

            if(current===version){

                count.textContent=
                    "Impossible de charger les produits.";

            }

        }

    }

    let timer;

    search.addEventListener("input",()=>{

        clearTimeout(timer);
        timer=setTimeout(apply,350);

    });

    for(const field of [
        category,currency,sort,stock,promo
    ]){

        field.addEventListener("change",apply);

    }

    get("sunu-filter-reset").addEventListener("click",()=>{

        search.value="";
        category.value="";
        currency.value="";
        sort.value="default";
        stock.checked=false;
        promo.checked=false;

        apply();

    });

})();