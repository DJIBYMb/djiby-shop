
/* SUNUSHOP_UNIFIED_JS_30I */

(function(){

    "use strict";

    function initialize(){

        const message=document.getElementById("message");

        function updateMessage(){

            if(!message) return;

            const classes=Array.from(message.classList);

            const error=classes.some(name=>
                ["error","danger","message-error",
                 "alert-error"].includes(name)
            );

            const success=classes.some(name=>
                ["success","message-success",
                 "alert-success"].includes(name)
            );

            const warning=classes.some(name=>
                ["warning","message-warning",
                 "alert-warning"].includes(name)
            );

            const kind=error
                ? "sunu-status-error"
                : warning
                    ? "sunu-status-warning"
                    : success
                        ? "sunu-status-success"
                        : "";

            for(const name of [
                "sunu-status-error",
                "sunu-status-warning",
                "sunu-status-success"
            ]){

                if(
                    message.classList.contains(name)
                    !==(name===kind)
                ){

                    message.classList.toggle(
                        name,
                        name===kind
                    );
                }
            }
        }

        function harmonizeFooters(){

            const footers=Array.from(
                document.querySelectorAll("body footer")
            );

            for(let index=0;index<footers.length;index++){

                if(index>0){

                    footers[index].classList.add(
                        "sunu-footer-secondary"
                    );
                }
            }
        }

        if(message){

            const observer=new MutationObserver(
                updateMessage
            );

            observer.observe(message,{

                attributes:true,
                attributeFilter:["class"],
                childList:true,
                subtree:true,
                characterData:true
            });

            updateMessage();
        }

        harmonizeFooters();
    }

    if(document.readyState==="loading"){

        document.addEventListener(
            "DOMContentLoaded",
            initialize,
            {once:true}
        );

    }else{

        initialize();
    }

})();
