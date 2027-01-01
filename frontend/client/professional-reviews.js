(function(){

    "use strict";

    const cache=new Map();
    const queue=[];
    let active=0;

    function processQueue(){

        while(active<4 && queue.length){

            const job=queue.shift();

            active++;

            Promise.resolve()
                .then(job)
                .finally(()=>{
                    active--;
                    processQueue();
                });

        }

    }

    function getReviews(id){

        if(cache.has(id)){
            return cache.get(id);
        }

        const promise=new Promise((resolve,reject)=>{

            queue.push(async()=>{

                try{

                    const response=await fetch(
                        "/api/v2/products/"+id+"/reviews",
                        {
                            credentials:"same-origin",
                            headers:{
                                Accept:"application/json"
                            }
                        }
                    );

                    if(!response.ok){
                        throw new Error("Avis indisponibles");
                    }

                    const rows=await response.json();

                    if(!Array.isArray(rows)){
                        throw new Error("Format invalide");
                    }

                    const ratings=rows
                        .map(row=>Number(row.rating))
                        .filter(value=>
                            Number.isInteger(value) &&
                            value>=1 && value<=5
                        );

                    resolve({
                        count:ratings.length,
                        limited:rows.length>=100,
                        average:ratings.length
                            ? ratings.reduce((a,b)=>a+b,0) /
                              ratings.length
                            : null
                    });

                }catch(error){

                    reject(error);

                }

            });

            processQueue();

        });

        cache.set(id,promise);

        promise.catch(()=>cache.delete(id));

        setTimeout(()=>{
            if(cache.get(id)===promise){
                cache.delete(id);
            }
        },60000);

        return promise;

    }

    function attach(card,product){

        const id=String(product.id);

        if(!/^[1-9][0-9]*$/.test(id) ||
           !Number.isSafeInteger(Number(id))){
            return card;
        }

        if(card.querySelector(".sunu-card-rating")){
            return card;
        }

        const rating=document.createElement("div");

        rating.className="sunu-card-rating";
        rating.textContent="Chargement des avis...";

        const title=card.querySelector("h3");

        if(title){
            title.after(rating);
        }else{
            card.append(rating);
        }

        getReviews(id).then(result=>{

            rating.replaceChildren();

            if(result.count===0){

                rating.textContent="Aucun avis";
                return;

            }

            const stars=document.createElement("span");

            stars.className="sunu-rating-stars";

            const rounded=Math.round(result.average);

            stars.textContent=
                "★".repeat(rounded)+
                "☆".repeat(5-rounded);

            stars.setAttribute("aria-hidden","true");

            const score=document.createElement("span");

            score.className="sunu-rating-score";

            score.textContent=
                result.average.toFixed(1)+" / 5";

            const count=document.createElement("small");

            count.textContent=result.limited
                ? "(100 derniers avis)"
                : "("+result.count+" avis)";

            rating.append(stars,score,count);

        }).catch(()=>{

            rating.textContent="Avis indisponibles";

        });

        return card;

    }

    window.sunuAttachProductRating=attach;

})();