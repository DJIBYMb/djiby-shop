"use strict";

function shopPersonalization(shop){

    const panel=el("div");

    panel.className="shop-personalization";

    const preview=el("div");

    preview.className="shop-brand-preview";

    for(const kind of ["banner","logo"]){

        if(!shop[kind+"_url"]) continue;

        const image=el("img");

        image.alt=kind==="logo"
            ? "Logo de la boutique"
            : "Bannière de la boutique";

        image.className="shop-"+kind;

        image.src="/api/v3/shops/"+
            shop.id+"/images/"+kind;

        preview.append(image);

    }

    panel.append(preview);

    const editor=el("div");

    editor.hidden=true;

    const name=inputField("Nom de boutique",shop.name);

    name.input.maxLength=120;

    const description=el("textarea");

    description.value=shop.description || "";

    description.maxLength=2000;

    description.placeholder="Description de la boutique";

    editor.append(

        name.wrapper,

        description,

        button("Enregistrer",async()=>{

            await api.request(
                "/api/v3/seller/shops/"+shop.id,
                {
                    method:"PATCH",
                    body:{
                        name:name.input.value,
                        description:description.value
                    }
                }
            );

            message("Boutique modifiée.");

            await loadShops();

        })

    );

    panel.append(

        button("Modifier la boutique",()=>{

            editor.hidden=!editor.hidden;

        }),

        editor

    );

    for(const kind of ["logo","banner"]){

        const form=el("div");

        const title=kind==="logo"
            ? "Logo"
            : "Bannière";

        const input=el("input");

        input.type="file";

        input.accept="image/jpeg,image/png,image/webp";

        form.append(

            el("p",title+" — 5 Mo maximum"),

            input,

            button("Enregistrer "+title,async()=>{

                const file=input.files[0];

                if(!file){

                    throw new Error("Choisissez une image.");

                }

                if(file.size>5*1024*1024){

                    throw new Error("Image supérieure à 5 Mo.");

                }

                const data=new FormData();

                data.append("image",file);

                await api.request(

                    "/api/v3/seller/shops/"+
                        shop.id+"/images/"+kind,

                    {
                        method:"POST",
                        body:data
                    }

                );

                message(title+" enregistré.");

                await loadShops();

            })

        );

        panel.append(form);

    }

    return panel;

}

function attachPrivateImage(container,blob){

    if(!container.isConnected) return;

    const url=URL.createObjectURL(blob);

    const image=el("img");

    image.className="private-product-image";

    image.alt="Photo du produit";

    image.addEventListener("load",()=>{

        URL.revokeObjectURL(url);

    },{once:true});

    image.addEventListener("error",()=>{

        URL.revokeObjectURL(url);

    },{once:true});

    container.append(image);

    image.src=url;

}

function productImageManager(product){

    const panel=el("div");

    panel.className="private-image-panel";

    const gallery=el("div");

    gallery.className="private-image-grid";

    let busy=false;

    async function refresh(){

        if(busy) return;

        busy=true;

        gallery.replaceChildren();

        try{

            const rows=await api.request(

                "/api/v3/seller/products/"+
                    product.id+"/images"

            );

            if(!gallery.isConnected) return;

            if(!rows.length){

                gallery.append(
                    el("p","Aucune photo.")
                );

            }

            for(const row of rows){

                if(!gallery.isConnected) return;

                const item=el("div");

                gallery.append(item);

                try{

                    const blob=await api.privateImage(
                        row.url
                    );

                    attachPrivateImage(item,blob);

                }catch{

                    item.append(
                        el("p","Photo inaccessible.")
                    );

                }

                item.append(

                    button("Supprimer",async()=>{

                        if(!confirm(
                            "Supprimer cette photo ? Le produit sera soumis à une nouvelle modération."
                        )) return;

                        await api.request(

                            "/api/v3/seller/products/"+
                            product.id+"/images/"+row.id,

                            {method:"DELETE"}

                        );

                        message("Photo supprimée.");

                        await loadProducts();

                    })

                );

            }

        }finally{

            busy=false;

        }

    }

    panel.append(

        button("Gérer les photos",refresh),

        gallery

    );

    return panel;

}