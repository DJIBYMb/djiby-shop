
"use strict";

(function(){

    const prefix="/api/v3/admin/messaging/moderation";

    const finance=document.getElementById("finance");

    if(!finance)
        throw new Error("Espace administration introuvable");

    let generation=0;
    let busy=false;
    let before=null;

    const urls=new Set();

    function el(tag,text,className){

        const node=document.createElement(tag);

        if(text!==undefined)
            node.textContent=String(text);

        if(className)
            node.className=className;

        return node;
    }

    function button(text,action){

        const node=el("button",text);

        node.type="button";

        node.addEventListener("click",async()=>{

            const current=generation;

            node.disabled=true;

            try{

                await action();

            }catch(error){

                if(current===generation)
                    feedback.textContent=error.message;

            }finally{

                node.disabled=false;
            }
        });

        return node;
    }

    const root=el(
        "section",undefined,"sunu-moderation"
    );

    root.id="messaging-moderation";

    const heading=el(
        "h2","Moderation de la messagerie"
    );

    const explanation=el(
        "p",
        "Seuls les contenus signales sont accessibles ici."
    );

    const stats=el(
        "div",undefined,"sunu-moderation-stats"
    );

    const toolbar=el(
        "div",undefined,"sunu-moderation-toolbar"
    );

    const filter=el("select");

    const options=[
        ["pending","En attente"],
        ["resolved","Contenus masques"],
        ["dismissed","Signalements rejetes"],
        ["all","Tout l'historique"]
    ];

    for(const [value,label] of options){

        const option=el("option",label);

        option.value=value;

        filter.append(option);
    }

    const feedback=el(
        "p","","sunu-moderation-feedback"
    );

    feedback.setAttribute("role","status");

    const list=el("div");

    const more=button(
        "Charger la suite",
        ()=>load(false)
    );

    more.hidden=true;

    toolbar.append(
        filter,
        button("Actualiser",()=>load(true))
    );

    root.append(
        heading,explanation,stats,
        toolbar,feedback,list,more
    );

    finance.append(root);

    function revoke(){

        for(const url of urls)
            URL.revokeObjectURL(url);

        urls.clear();
    }

    function clear(){

        generation++;
        busy=false;
        before=null;

        revoke();

        list.replaceChildren();
        stats.replaceChildren();

        feedback.textContent="";
        more.hidden=true;
    }

    function date(value){

        return value
            ? new Date(Number(value)*1000)
                .toLocaleString("fr-FR")
            : "-";
    }

    function renderSummary(data){

        stats.replaceChildren();

        const fields=[
            ["En attente",data.pending],
            ["Masques",data.resolved],
            ["Rejetes",data.dismissed],
            ["Total",data.total]
        ];

        for(const [label,value] of fields){

            const card=el(
                "div",undefined,"sunu-moderation-stat"
            );

            card.append(
                el("strong",value),
                el("span",label)
            );

            stats.append(card);
        }
    }

    async function showPhoto(row,container){

        const current=generation;

        const blob=await api.moderationPhoto(
            prefix+"/reports/"+row.id+"/image"
        );

        if(current!==generation ||
           !container.isConnected)
            return;

        if(!["image/png","image/jpeg"].includes(row.mime_type))
            throw new Error("Format photo interdit");

        const typed=new Blob([blob],{
            type:row.mime_type
        });

        const url=URL.createObjectURL(typed);

        urls.add(url);

        const image=el("img");

        image.src=url;
        image.alt="Photo signalee";
        image.className="sunu-moderation-photo";

        const close=button("Fermer la photo",()=>{

            URL.revokeObjectURL(url);
            urls.delete(url);

            container.replaceChildren(
                button(
                    "Examiner la photo",
                    ()=>showPhoto(row,container)
                )
            );
        });

        container.replaceChildren(image,close);
    }

    async function decide(row,action,reason){

        const current=generation;

        const text=reason.value.trim();

        if(!text || text.length>500)
            throw new Error(
                "Indiquez un motif de decision."
            );

        if(!confirm(
            action==="hide"
                ?"Masquer ce contenu signale ?"
                :"Rejeter ce signalement ?"
        )) return;

        await api.request(
            "/api/v3/admin/messaging/reports/"+row.id,{
                method:"PATCH",
                body:{
                    action,
                    reason:text
                }
            }
        );

        if(current!==generation) return;

        await load(true);

        feedback.textContent="Decision enregistree.";
    }

    function render(row){

        const card=el(
            "article",undefined,"sunu-moderation-card"
        );

        const labels={
            pending:"En attente",
            resolved:"Contenu masque",
            dismissed:"Signalement rejete"
        };

        card.append(

            el("h3","Signalement #"+row.id),

            el(
                "strong",
                labels[row.status]||row.status
            ),

            el(
                "p",
                "Expediteur : "+
                row.sender_first_name+" "+
                row.sender_last_name+
                " (#"+row.sender_id+")"
            ),

            el(
                "p",
                "Auteur du signalement : "+
                row.reporter_first_name+" "+
                row.reporter_last_name+
                " (#"+row.reporter_id+")"
            ),

            el(
                "p",
                "Conversation #"+row.conversation_id+
                " - Message #"+row.message_id
            ),

            el("p","Date : "+date(row.created_at)),

            el("h4","Motif du signalement"),

            el("p",row.reason,"sunu-moderation-content"),

            el("h4","Contenu signale"),

            el(
                "p",
                row.reported_body,
                "sunu-moderation-content"
            )
        );

        if(row.image_id){

            const container=el("div");

            container.append(

                el(
                    "p",
                    "Photo jointe : "+
                    Math.ceil(row.size/1024)+" Kio"
                ),

                button(
                    "Examiner la photo",
                    ()=>showPhoto(row,container)
                )
            );

            card.append(container);
        }

        if(row.status==="pending"){

            const reason=el("textarea");

            reason.maxLength=500;
            reason.rows=3;
            reason.placeholder="Motif de la decision";

            const actions=el(
                "div",undefined,"sunu-moderation-actions"
            );

            actions.append(

                button(
                    "Masquer le contenu",
                    ()=>decide(row,"hide",reason)
                ),

                button(
                    "Rejeter le signalement",
                    ()=>decide(row,"dismiss",reason)
                )
            );

            card.append(reason,actions);

        }else{

            card.append(

                el("h4","Decision administrative"),

                el("p",row.decision_reason||"-"),

                el(
                    "p",
                    "Administrateur #"+row.admin_id+
                    " - "+date(row.decided_at)
                )
            );
        }

        list.append(card);
    }

    async function load(reset=true){

        if(reset)
            clear();

        if(busy) return;

        busy=true;

        const current=generation;

        try{

            const query=new URLSearchParams({
                status:filter.value
            });

            if(before!==null)
                query.set("before",String(before));

            const [summary,rows]=await Promise.all([

                api.request(prefix+"/summary"),

                api.request(
                    prefix+"/reports?"+query.toString()
                )
            ]);

            if(current!==generation) return;

            renderSummary(summary);

            if(reset && rows.length===0){

                list.append(el(
                    "p","Aucun signalement."
                ));
            }

            for(const row of rows)
                render(row);

            before=rows.length
                ? rows.at(-1).id
                : null;

            more.hidden=rows.length<50;

        }finally{

            if(current===generation)
                busy=false;
        }
    }

    filter.addEventListener("change",()=>{

        load(true).catch(error=>{

            feedback.textContent=error.message;
        });
    });

    document.addEventListener("click",event=>{

        const control=event.target.closest("[data-page]");

        if(!control) return;

        if(control.dataset.page==="finance"){

            load(true).catch(error=>{

                feedback.textContent=error.message;
            });

        }else{

            clear();
        }
    });

    window.addEventListener(
        "admin-session-expired",clear
    );

    window.sunuMessagingModeration={
        load,clear
    };

})();
