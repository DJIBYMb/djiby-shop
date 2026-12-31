
"use strict";

window.createSunuMessaging=function(api){

    const prefix="/api/v3/messaging/conversations";

    const root=document.getElementById("messaging-panel");

    let selected=null;
    let generation=0;
    let timer=null;
    let refreshing=false;
    let sending=false;
    let pendingText=null;
    let pendingPhoto=null;
    let lastRead=0;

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

            node.disabled=true;

            try{

                await action();

            }catch(error){

                status.textContent=error.message;

            }finally{

                node.disabled=false;
            }
        });

        return node;
    }

    const title=el("h1","Messages SunuShop");

    const status=el("p","","sunu-msg-status");
    status.setAttribute("role","status");

    const layout=el("div",undefined,"sunu-msg-layout");

    const sidebar=el("aside",undefined,"sunu-msg-sidebar");

    const list=el("div");

    const thread=el("section",undefined,"sunu-msg-thread");

    const header=el("div",undefined,"sunu-msg-header");

    const history=el("div",undefined,"sunu-msg-history");

    const composer=el("div",undefined,"sunu-msg-composer");

    const input=el("textarea");

    input.placeholder="Ecrivez votre message...";
    input.maxLength=2000;
    input.rows=3;

    const photo=el("input");

    photo.type="file";
    photo.accept="image/png,image/jpeg";

    const sendButton=button("Envoyer",sendText);

    const photoButton=button("Envoyer la photo",sendPhoto);

    composer.append(
        input,sendButton,photo,photoButton
    );

    composer.hidden=true;

    sidebar.append(
        el("h2","Conversations"),
        button("Actualiser",refresh),
        list
    );

    thread.append(header,history,composer);

    layout.append(sidebar,thread);

    root.append(title,status,layout);

    function visible(){

        return api.connected() &&
            root.isConnected &&
            root.getClientRects().length>0 &&
            !document.hidden;
    }

    function revoke(){

        for(const url of urls)
            URL.revokeObjectURL(url);

        urls.clear();
    }

    function clear(){

        generation++;

        selected=null;
        pendingText=null;
        pendingPhoto=null;
        lastRead=0;

        clearTimeout(timer);
        timer=null;

        revoke();

        list.replaceChildren();
        history.replaceChildren();
        header.replaceChildren();

        input.value="";
        photo.value="";
        composer.hidden=true;

        status.textContent="";

        const nav=document.getElementById("messaging-nav");

        if(nav) nav.textContent="Messages";
    }

    function schedule(){

        clearTimeout(timer);

        if(!visible()) return;

        timer=setTimeout(async()=>{

            try{

                await refresh();

            }catch(error){

                status.textContent=error.message;

            }finally{

                schedule();
            }

        },5000);
    }

    async function loadList(){

        const current=generation;

        const rows=await api.request(prefix);

        if(current!==generation || !visible()) return;

        list.replaceChildren();

        const unread=rows.reduce(
            (sum,row)=>sum+Number(row.unread||0),0
        );

        const nav=document.getElementById("messaging-nav");

        if(nav){

            nav.textContent=unread
                ? "Messages ("+unread+")"
                : "Messages";
        }

        if(!rows.length){

            list.append(el(
                "p","Aucune conversation."
            ));
        }

        for(const row of rows){

            const control=button(
                (row.product_name || row.shop_name)+
                " - #"+row.id+
                (row.unread?" ("+row.unread+")":""),
                ()=>select(row.id)
            );

            control.className=
                "sunu-msg-conversation"+
                (selected===row.id?" active":"");

            list.append(control);
        }
    }

    async function displayPhoto(container,image,id,current){

        const blob=await api.messagingPhoto(
            prefix+"/"+id+"/images/"+image.id
        );

        if(current!==generation ||
           !container.isConnected ||
           !visible()) return;

        const typed=new Blob([blob],{
            type:image.mime_type
        });

        const url=URL.createObjectURL(typed);

        urls.add(url);

        const link=el("a","Ouvrir la photo");

        link.href=url;
        link.download=image.mime_type==="image/png"
            ? "sunushop-photo.png"
            : "sunushop-photo.jpg";

        const img=el("img");

        img.src=url;
        img.alt="Photo de la conversation";
        img.className="sunu-msg-photo";

        container.replaceChildren(img,link);
    }

    function renderMessages(data,images,container){

        const current=generation;
        const id=selected;

        const map=new Map(
            images.map(image=>[image.message_id,image])
        );

        for(const msg of data.messages){

            const own=msg.sender_id===data.currentUserId;

            const bubble=el(
                "article",undefined,
                "sunu-msg-bubble "+
                (own?"own":"received")
            );

            bubble.append(el(
                "strong",own?"Vous":"Correspondant"
            ));

            if(msg.hidden){

                bubble.append(el(
                    "p","Message masque par moderation."
                ));

            }else if(map.has(msg.id)){

                const image=map.get(msg.id);

                const target=el("div");

                target.append(button(
                    "Afficher la photo",
                    ()=>displayPhoto(
                        target,image,id,current
                    )
                ));

                bubble.append(target);

            }else{

                bubble.append(el("p",msg.body));
            }

            const time=new Date(
                Number(msg.created_at)*1000
            ).toLocaleString("fr-FR");

            bubble.append(el(
                "small",
                time+(own && msg.id<=data.otherLastRead
                    ?" - Lu":"")
            ));

            if(!own && !msg.hidden){

                bubble.append(button(
                    "Signaler",async()=>{

                        const reason=prompt(
                            "Motif du signalement :"
                        );

                        if(!reason?.trim()) return;

                        await api.request(
                            prefix+"/"+id+"/report",{
                                method:"POST",
                                body:{
                                    messageId:msg.id,
                                    reason:reason.trim()
                                }
                            }
                        );

                        if(current===generation)
                            status.textContent=
                                "Signalement transmis.";
                    }
                ));
            }

            container.append(bubble);
        }
    }

    let signature="";

    async function loadThread(){

        if(selected===null) return;

        const current=generation;
        const id=selected;

        const [data,images]=await Promise.all([

            api.request(prefix+"/"+id),

            api.request(prefix+"/"+id+"/images")

        ]);

        if(current!==generation ||
           selected!==id ||
           !visible()) return;

        const nextSignature=JSON.stringify({
            id,
            messages:data.messages,
            images,
            read:data.otherLastRead,
            blocked:data.blocked,
            status:data.conversation.status
        });

        if(signature!==nextSignature){

            signature=nextSignature;

            revoke();

            header.replaceChildren();
            history.replaceChildren();

            const conversation=data.conversation;

            header.append(el(
                "h2",
                conversation.product_name ||
                conversation.shop_name
            ));

            header.append(el(
                "p","Conversation #"+id+
                (conversation.order_item_id
                    ?" - Article commande #"+
                    conversation.order_item_id:"")
            ));

            if(data.blocked){

                header.append(el(
                    "p","Communication bloquee."
                ));
            }

            header.append(

                button("Bloquer",async()=>{

                    if(!confirm("Bloquer ce correspondant ?"))
                        return;

                    await api.request(
                        prefix+"/"+id+"/block",{
                            method:"PUT",
                            body:{enabled:true}
                        }
                    );

                    await refresh();
                }),

                button("Retirer mon blocage",async()=>{

                    await api.request(
                        prefix+"/"+id+"/block",{
                            method:"PUT",
                            body:{enabled:false}
                        }
                    );

                    await refresh();
                })
            );

            if(data.nextBefore){

                const older=button(
                    "Charger les anciens messages",
                    async()=>{

                        const cursor=older.dataset.before;

                        const [page,pictures]=
                            await Promise.all([

                                api.request(
                                    prefix+"/"+id+
                                    "?before="+cursor
                                ),

                                api.request(
                                    prefix+"/"+id+
                                    "/images?before="+cursor
                                )
                            ]);

                        if(current!==generation ||
                           !older.isConnected) return;

                        const batch=el("div");

                        renderMessages(
                            page,pictures,batch
                        );

                        older.after(batch);

                        if(page.nextBefore){

                            older.dataset.before=
                                page.nextBefore;

                        }else{

                            older.remove();
                        }
                    }
                );

                older.dataset.before=data.nextBefore;

                history.append(older);
            }

            renderMessages(data,images,history);

            history.scrollTop=history.scrollHeight;
        }

        composer.hidden=
            data.blocked ||
            data.conversation.status!=="active";

        const latest=data.messages.at(-1)?.id;

        if(latest && latest>lastRead){

            await api.request(
                prefix+"/"+id+"/read",{
                    method:"PUT",
                    body:{messageId:latest}
                }
            );

            if(current===generation)
                lastRead=latest;
        }
    }

    async function refresh(){

        if(refreshing || !visible()) return;

        refreshing=true;

        try{

            await loadThread();
            await loadList();

        }finally{

            refreshing=false;
        }
    }

    async function select(id){

        if(!Number.isSafeInteger(id) || id<1)
            throw new Error("Conversation invalide");

        generation++;

        selected=id;
        lastRead=0;
        signature="";

        pendingText=null;
        pendingPhoto=null;

        input.value="";
        photo.value="";

        revoke();

        history.replaceChildren();
        header.replaceChildren();

        composer.hidden=true;

        await loadThread();
        await loadList();

        schedule();
    }

    async function sendText(){

        if(sending || selected===null || !visible())
            return;

        const body=input.value.trim();

        if(!body) return;

        const id=selected;
        const current=generation;

        if(!pendingText || pendingText.body!==body){

            pendingText={
                body,
                clientKey:crypto.randomUUID()
            };
        }

        sending=true;

        try{

            await api.request(
                prefix+"/"+id+"/messages",{
                    method:"POST",
                    body:pendingText
                }
            );

            if(current!==generation) return;

            pendingText=null;
            input.value="";

            await refresh();

        }finally{

            sending=false;
        }
    }

    async function sendPhoto(){

        if(sending || selected===null || !visible())
            return;

        const file=photo.files[0];

        if(!file)
            throw new Error("Selectionnez une photo.");

        if(file.size>2097152 ||
           !["image/png","image/jpeg"].includes(file.type))
            throw new Error("Photo JPEG ou PNG, 2 Mio maximum.");

        const current=generation;
        const id=selected;

        if(!pendingPhoto || pendingPhoto.file!==file){

            pendingPhoto={
                file,
                key:crypto.randomUUID()
            };
        }

        const body=new FormData();

        body.append("image",file);
        body.append("clientKey",pendingPhoto.key);

        sending=true;

        try{

            await api.request(
                prefix+"/"+id+"/images",{
                    method:"POST",body
                }
            );

            if(current!==generation) return;

            pendingPhoto=null;
            photo.value="";

            await refresh();

        }finally{

            sending=false;
        }
    }

    async function open(){

        if(!api.connected())
            throw new Error("Connectez-vous.");

        await refresh();

        schedule();
    }

    document.addEventListener("visibilitychange",()=>{

        if(visible()){

            refresh().catch(error=>{
                status.textContent=error.message;
            });

            schedule();

        }else{

            clearTimeout(timer);
        }
    });

    document.addEventListener("click",event=>{

        const control=event.target.closest("[data-page]");

        if(control && control.dataset.page!=="messaging"){

            clearTimeout(timer);
        }
    });

    return {open,select,clear};
};
