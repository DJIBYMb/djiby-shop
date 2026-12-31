
"use strict";

window.createSunuClaimsPanel=function(role,api){

    const admin=role==="admin";
    const buyer=role==="client";

    const prefix=admin
        ?"/api/v3/admin/claims"
        :buyer
            ?"/api/v3/claims"
            :"/api/v3/seller/claims";

    const statuses={
        pending:"En attente",
        seller_replied:"Reponse du vendeur",
        escalated:"Mediation SunuShop",
        approved:"Approuve",
        rejected:"Rejete",
        closed:"Ferme"
    };

    const categories={
        not_received:"Produit non recu",
        damaged:"Produit endommage",
        not_conforming:"Produit non conforme",
        incomplete:"Produit incomplet",
        wrong_product:"Mauvais produit",
        other:"Autre motif"
    };

    const types={
        cancellation:"Annulation",
        return:"Retour",
        refund:"Remboursement",
        dispute:"Litige"
    };

    let generation=0;

    function el(tag,text){

        const node=document.createElement(tag);

        if(text!==undefined)
            node.textContent=String(text);

        return node;
    }

    function button(text,action){

        const node=el("button",text);

        node.type="button";

        node.addEventListener("click",async()=>{

            node.disabled=true;

            try{
                await action();
            }catch(error){
                alert(error.message);
            }finally{
                node.disabled=false;
            }
        });

        return node;
    }

    function select(values){

        const node=el("select");

        for(const [value,label] of Object.entries(values)){

            const option=el("option",label);

            option.value=value;

            node.append(option);
        }

        return node;
    }

    function textarea(placeholder,max){

        const node=el("textarea");

        node.placeholder=placeholder;
        node.maxLength=max;
        node.rows=3;

        return node;
    }

    function card(title){

        const node=el("article");

        node.className="sunu-claim-card";

        node.append(el("h3",title));

        return node;
    }

    function date(value){

        return new Date(
            Number(value)*1000
        ).toLocaleString("fr-FR");
    }

    function panel(){

        return document.getElementById(
            "sunu-claims-panel"
        );
    }

    function clear(){

        generation++;

        panel()?.replaceChildren();
    }

    async function request(url,method,body){

        return api.request(url,{
            method,
            body
        });
    }

    async function createClaimForm(container){

        const current=generation;

        const rows=await api.request("/api/v2/orders");

        if(current!==generation) return;

        if(!rows.length) return;

        const node=card("Ouvrir une reclamation");

        const products=select(
            Object.fromEntries(
                rows.map(row=>[
                    row.id,
                    row.name+" - Commande #"+row.order_id
                ])
            )
        );

        const type=select(types);
        const category=select(categories);

        const reason=textarea(
            "Expliquez votre probleme...",
            2000
        );

        node.append(
            el("label","Article concerne"),
            products,
            el("label","Type de demande"),
            type,
            el("label","Motif"),
            category,
            reason
        );

        node.append(button(
            "Envoyer la reclamation",
            async()=>{

                if(current!==generation) return;

                if(reason.value.trim().length<3)
                    throw new Error("Precisez votre probleme.");

                if(!confirm("Envoyer cette reclamation ?"))
                    return;

                const result=await request(
                    prefix,
                    "POST",
                    {
                        itemId:Number(products.value),
                        type:type.value,
                        reason:reason.value.trim()
                    }
                );

                if(current!==generation) return;

                try{

                    await request(
                        prefix+"/"+result.id+"/category",
                        "PUT",
                        {category:category.value}
                    );

                }catch(error){

                    alert(
                        "Reclamation creee, mais motif detaille non enregistre : "+
                        error.message
                    );
                }

                if(current===generation)
                    await load();
            }
        ));

        container.append(node);
    }

    async function openClaim(id){

        const current=++generation;

        const [result,advanced]=await Promise.all([
            api.request(prefix+"/"+id),
            api.request(prefix+"/"+id+"/advanced")
        ]);

        if(current!==generation) return;

        const claim=result.claim;
        const container=panel();

        container.replaceChildren();

        container.append(
            button("Retour aux reclamations",load)
        );

        const info=card("Reclamation #"+id);

        info.append(
            el("p","Statut : "+
                (statuses[claim.status]||claim.status)),
            el("p","Type : "+
                (types[claim.type]||claim.type)),
            el("p","Motif : "+
                (categories[advanced.category]||"Non precise")),
            el("p",claim.reason),
            el("p","Date : "+date(claim.created_at)),
            el("p",advanced.financialHold
                ?"Solde de cet article bloque"
                :"Aucun blocage lie a ce dossier")
        );

        container.append(info);

        const active=[
            "pending",
            "seller_replied",
            "escalated"
        ].includes(claim.status);

        if(buyer && claim.status==="pending"){

            const category=select(categories);

            if(advanced.category)
                category.value=advanced.category;

            info.append(
                category,
                button("Modifier le motif",async()=>{

                    if(current!==generation) return;

                    await request(
                        prefix+"/"+id+"/category",
                        "PUT",
                        {category:category.value}
                    );

                    if(current===generation)
                        await openClaim(id);
                })
            );
        }

        const evidence=card("Preuves justificatives");

        for(const file of advanced.evidence){

            evidence.append(
                el("p",
                    "Preuve #"+file.id+
                    " - "+file.role+
                    " - "+Math.ceil(file.size/1024)+" Ko"
                ),
                button("Telecharger la preuve",async()=>{

                    if(current!==generation) return;

                    const blob=await api.claimEvidence(
                        prefix+"/"+id+"/evidence/"+file.id
                    );

                    if(current!==generation) return;

                    const url=URL.createObjectURL(blob);
                    const link=el("a");

                    link.href=url;

                    link.download="preuve-"+file.id+
                        (file.mime_type==="image/png"
                            ?".png":".jpg");

                    link.click();

                    setTimeout(
                        ()=>URL.revokeObjectURL(url),
                        1000
                    );
                })
            );
        }

        if(active){

            const input=el("input");

            input.type="file";
            input.accept="image/png,image/jpeg";

            evidence.append(
                el("p","JPEG ou PNG - 5 Mo maximum"),
                input,
                button("Ajouter une preuve",async()=>{

                    if(current!==generation) return;

                    const file=input.files[0];

                    if(!file)
                        throw new Error("Choisissez une photo.");

                    if(file.size>5*1024*1024)
                        throw new Error("Photo trop volumineuse.");

                    const form=new FormData();

                    form.append("evidence",file);

                    await request(
                        prefix+"/"+id+"/evidence",
                        "POST",
                        form
                    );

                    if(current===generation)
                        await openClaim(id);
                })
            );
        }

        container.append(evidence);

        const discussion=card("Discussion du dossier");

        for(const row of result.messages){

            const message=el("div");

            message.className="sunu-claim-message";

            message.append(
                el("strong",({
                    buyer:"Client",
                    seller:"Vendeur",
                    admin:"SunuShop"
                })[row.role]||row.role),
                el("p",row.message),
                el("small",date(row.created_at))
            );

            discussion.append(message);
        }

        if(active){

            const message=textarea(
                "Ecrivez votre message...",
                3000
            );

            discussion.append(
                message,
                button(
                    admin?"Intervenir dans le dossier":"Envoyer",
                    async()=>{

                        if(current!==generation) return;

                        await request(
                            prefix+"/"+id+
                            (admin?"/mediation":"/messages"),
                            "POST",
                            {message:message.value.trim()}
                        );

                        if(current===generation)
                            await openClaim(id);
                    }
                )
            );
        }

        container.append(discussion);

        const actions=card("Actions et decisions");

        if(buyer && [
            "pending","seller_replied"
        ].includes(claim.status)){

            actions.append(button(
                "Demander l'intervention de SunuShop",
                async()=>{

                    if(current!==generation) return;

                    await request(
                        prefix+"/"+id+"/escalate",
                        "POST"
                    );

                    if(current===generation)
                        await openClaim(id);
                }
            ));
        }

        if(advanced.reopening){

            actions.append(
                el("p","Reouverture : "+
                    (statuses[advanced.reopening.status]||
                     advanced.reopening.status)),
                el("p",advanced.reopening.reason)
            );

            if(advanced.reopening.decision_reason){

                actions.append(el(
                    "p",
                    advanced.reopening.decision_reason
                ));
            }
        }

        if(buyer &&
           claim.status==="rejected" &&
           !advanced.reopening &&
           Date.now()/1000-claim.updated_at<=7*86400){

            const reason=textarea(
                "Pourquoi souhaitez-vous rouvrir le dossier ?",
                2000
            );

            actions.append(
                reason,
                button("Demander une reouverture",async()=>{

                    if(current!==generation) return;

                    await request(
                        prefix+"/"+id+"/reopen",
                        "POST",
                        {reason:reason.value.trim()}
                    );

                    if(current===generation)
                        await openClaim(id);
                })
            );
        }

        if(admin && active){

            const reopeningPending=
                advanced.reopening?.status==="pending";

            const reason=textarea(
                "Justification obligatoire de la decision",
                2000
            );

            actions.append(reason);

            for(const [status,label] of [
                ["approved","Approuver"],
                ["rejected","Rejeter"]
            ]){

                actions.append(button(
                    reopeningPending
                        ?label+" la reouverture"
                        :label+" la reclamation",
                    async()=>{

                        if(current!==generation) return;

                        if(!confirm("Confirmer cette decision ?"))
                            return;

                        await request(
                            prefix+"/"+id+
                            (reopeningPending?"/reopening":""),
                            "PATCH",
                            {
                                status,
                                reason:reason.value.trim()
                            }
                        );

                        if(current===generation)
                            await openClaim(id);
                    }
                ));
            }
        }

        if(admin &&
           claim.status==="approved" &&
           claim.type==="refund"){

            actions.append(button(
                "Preparer le remboursement simule",
                async()=>{

                    if(current!==generation) return;

                    if(!confirm(
                        "Simulation uniquement. Continuer ?"
                    )) return;

                    const result=await request(
                        prefix+"/"+id+"/refund",
                        "POST"
                    );

                    alert(
                        "Remboursement simule prepare #"+result.id
                    );

                    if(current===generation)
                        await openClaim(id);
                }
            ));
        }

        container.append(actions);

        const history=card("Historique complet");

        for(const row of result.history){

            history.append(
                el("p",date(row.created_at)+" - "+row.action)
            );
        }

        container.append(history);
    }

    async function load(){

        const current=++generation;

        const container=panel();

        if(!container) return;

        container.replaceChildren(
            el("h2","Reclamations et litiges"),
            el("p","Chargement...")
        );

        const rows=await api.request(prefix);

        if(current!==generation) return;

        container.replaceChildren(
            el("h2","Reclamations et litiges"),
            button("Actualiser",load)
        );

        if(admin){

            const stats=await api.request(
                "/api/v3/admin/claims-dashboard"
            );

            if(current!==generation) return;

            const summary=card("Statistiques des litiges");

            for(const row of stats.statuses){

                summary.append(
                    el("p",
                        (statuses[row.status]||row.status)+
                        " : "+row.total
                    )
                );
            }

            summary.append(
                el("p","Reouvertures en attente : "+
                    stats.pendingReopenings),
                el("p","Preuves : "+stats.evidenceCount)
            );

            container.append(summary);
        }

        if(buyer){

            await createClaimForm(container);

            if(current!==generation) return;
        }

        const filter=select({
            all:"Tous les statuts",
            ...statuses
        });

        const list=el("div");

        function render(){

            list.replaceChildren();

            const filtered=rows.filter(row=>
                filter.value==="all" ||
                row.status===filter.value
            );

            if(!filtered.length){

                list.append(el("p","Aucun dossier."));
            }

            for(const row of filtered){

                const node=card(
                    "Dossier #"+row.id
                );

                node.append(
                    el("p",row.product_name||"Article concerne"),
                    el("p",statuses[row.status]||row.status),
                    el("p",types[row.type]||row.type),
                    button("Consulter le dossier",()=>openClaim(row.id))
                );

                list.append(node);
            }
        }

        filter.addEventListener("change",render);

        container.append(filter,list);

        render();
    }

    return Object.freeze({load,clear});
};

/* SUNUSHOP_CLAIMS_26F */
