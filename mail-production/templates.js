
"use strict";

function escapeHtml(value) {

    return String(value ?? "")
        .replace(/&/g,"&amp;")
        .replace(/</g,"&lt;")
        .replace(/>/g,"&gt;")
        .replace(/"/g,"&quot;")
        .replace(/'/g,"&#39;");
}

function template(title,paragraphs,code=null) {

    const content = paragraphs.map(
        text => "<p>"+escapeHtml(text)+"</p>"
    ).join("");

    const codeBlock = code === null ? "" :
        '<div style="background:#edf7ef;padding:20px;'+
        'font-size:20px;font-weight:bold;'+
        'overflow-wrap:anywhere;border-radius:8px">'+
        escapeHtml(code)+"</div>";

    return '<!DOCTYPE html><html lang="fr"><body '+
        'style="background:#f4f6f5;font-family:Arial,sans-serif;'+
        'color:#17251c;padding:20px">'+
        '<div style="max-width:600px;margin:auto;background:white;'+
        'padding:30px;border-radius:12px">'+
        '<h1 style="color:#15803d">SunuShop</h1>'+
        '<h2>'+escapeHtml(title)+'</h2>'+
        content+codeBlock+
        '<hr style="border:0;border-top:1px solid #dddddd">'+
        '<p style="font-size:12px;color:#666666">'+
        'Message automatique de SunuShop. '+
        'Ne communiquez jamais vos codes de securite.'+
        '</p></div></body></html>';
}

function verification(token) {

    const title = "Verification de votre compte SunuShop";

    const paragraphs = [
        "Bienvenue sur SunuShop.",
        "Utilisez le code suivant pour verifier votre adresse e-mail.",
        "Si vous ne connaissez pas cette demande, ignorez ce message."
    ];

    return {
        subject:title,
        text:paragraphs.join("\n\n")+"\n\n"+token,
        html:template(title,paragraphs,token)
    };
}

function passwordReset(token) {

    const title = "Reinitialisation de votre mot de passe";

    const paragraphs = [
        "Une demande de reinitialisation a ete effectuee.",
        "Utilisez le code suivant dans votre espace SunuShop.",
        "Si vous ne connaissez pas cette demande, ignorez ce message."
    ];

    return {
        subject:title,
        text:paragraphs.join("\n\n")+"\n\n"+token,
        html:template(title,paragraphs,token)
    };
}

function welcome(name) {

    const title = "Bienvenue sur SunuShop";

    const paragraphs = [
        "Bonjour "+name+",",
        "Votre compte SunuShop est maintenant actif.",
        "Vous pouvez acceder a votre espace personnel."
    ];

    return {
        subject:title,
        text:paragraphs.join("\n\n"),
        html:template(title,paragraphs)
    };
}

function sellerApproved(name) {

    const title = "Votre compte vendeur est approuve";

    const paragraphs = [
        "Bonjour "+name+",",
        "Votre demande de compte vendeur a ete approuvee.",
        "Vous pouvez maintenant gerer votre boutique et vos produits."
    ];

    return {
        subject:title,
        text:paragraphs.join("\n\n"),
        html:template(title,paragraphs)
    };
}

function orderConfirmation(orderId) {

    const title = "Confirmation de votre commande SunuShop";

    const paragraphs = [
        "Votre commande numero "+orderId+" a ete enregistree.",
        "Consultez votre espace client pour suivre son evolution."
    ];

    return {
        subject:title,
        text:paragraphs.join("\n\n"),
        html:template(title,paragraphs)
    };
}

function shipmentUpdate(shipmentId,status) {

    const title = "Suivi de votre livraison SunuShop";

    const paragraphs = [
        "Votre colis numero "+shipmentId+" a ete mis a jour.",
        "Nouveau statut : "+status,
        "Consultez votre espace client pour plus de details."
    ];

    return {
        subject:title,
        text:paragraphs.join("\n\n"),
        html:template(title,paragraphs)
    };
}

module.exports = {
    verification,
    passwordReset,
    welcome,
    sellerApproved,
    orderConfirmation,
    shipmentUpdate
};
