
"use strict";

const navigation = document.getElementById("documents");
const content = document.getElementById("content");
const feedback = document.getElementById("feedback");

function element(tag,text) {

    const node = document.createElement(tag);

    if (text!==undefined) {
        node.textContent=text;
    }

    return node;
}

function display(documentData) {

    content.replaceChildren();

    content.append(
        element("h2",documentData.title),
        element("p","Version : "+documentData.version),
        element("p","Statut : document provisoire")
    );

    for (const [title,text] of documentData.sections) {

        content.append(
            element("h3",title),
            element("p",text)
        );
    }
}

async function start() {

    const response = await fetch(
        "/api/v3/legal/documents",
        {cache:"no-store"}
    );

    if (!response.ok) {
        throw new Error("Documents indisponibles");
    }

    const documents = await response.json();

    for (const documentData of documents) {

        const button = element(
            "button",documentData.title
        );

        button.type="button";

        button.addEventListener("click",()=>{

            display(documentData);
        });

        navigation.append(button);
    }

    if (documents.length) {
        display(documents[0]);
    }
}

start().catch(error=>{

    feedback.textContent=error.message;
});
