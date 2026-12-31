"use strict";

function adminProductPreview(productId){

    const panel=el("div");

    panel.className="private-image-panel";

    const gallery=el("div");

    gallery.className="private-image-grid";

    const control=el("button","Prévisualiser les photos");

    control.type="button";

    control.addEventListener("click",async()=>{

        const current=generation;

        control.disabled=true;

        gallery.replaceChildren();

        try{

            const rows=await api.request(

                "/api/v3/admin/products/"+
                productId+"/images"

            );

            if(current!==generation ||
               !gallery.isConnected) return;

            if(!rows.length){

                gallery.append(
                    el("p","Aucune photo disponible.")
                );

            }

            for(const row of rows){

                const blob=await api.privateImage(
                    row.url
                );

                if(current!==generation ||
                   !gallery.isConnected) return;

                const url=URL.createObjectURL(blob);

                const image=el("img");

                image.className="private-product-image";

                image.alt="Photo à modérer";

                image.addEventListener("load",()=>{

                    URL.revokeObjectURL(url);

                },{once:true});

                image.addEventListener("error",()=>{

                    URL.revokeObjectURL(url);

                },{once:true});

                gallery.append(image);

                image.src=url;

            }

        }catch(error){

            if(current===generation){

                message(error.message);

            }

        }finally{

            control.disabled=false;

        }

    });

    panel.append(control,gallery);

    return panel;

}