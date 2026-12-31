
"use strict";

const documents = {

    terms: {
        title:"Conditions generales d'utilisation",
        sections:[
            ["Objet",
             "Djibyshop est une plateforme permettant aux clients de consulter des produits et aux vendeurs autorises de proposer leurs produits."],

            ["Compte utilisateur",
             "Les utilisateurs doivent fournir des informations exactes et proteger leurs identifiants."],

            ["Securite",
             "Toute tentative de fraude, usurpation de compte ou utilisation abusive est interdite."],

            ["Moderation",
             "La plateforme peut prendre des mesures proportionnees en cas de violation des regles, sous reserve des droits applicables."],

            ["Reclamations",
             "Les utilisateurs peuvent transmettre leurs reclamations depuis leur espace personnel."]
        ]
    },

    sales: {
        title:"Conditions generales de vente",
        sections:[
            ["Identification du vendeur",
             "Le vendeur responsable de chaque offre doit etre identifiable avant la commande."],

            ["Prix",
             "Les prix, taxes applicables et frais de livraison doivent etre communiques avant la validation de la commande."],

            ["Paiement",
             "Stripe est le prestataire de paiement prevu. Les paiements sont actuellement simules."],

            ["Commande",
             "Le client doit pouvoir verifier le contenu et le montant de sa commande avant confirmation."],

            ["Droits du consommateur",
             "Les garanties legales et droits obligatoires applicables ne peuvent pas etre supprimes par les conditions de la plateforme."]
        ]
    },

    privacy: {
        title:"Politique de confidentialite",
        sections:[
            ["Donnees traitees",
             "La plateforme peut traiter les informations de compte, de contact, de livraison, de commande et de securite."],

            ["Finalites",
             "Ces informations servent notamment a gerer les comptes, les commandes, les livraisons, la securite et les reclamations."],

            ["Destinataires",
             "Les donnees necessaires peuvent etre communiquees aux vendeurs concernes et aux prestataires autorises."],

            ["Paiements",
             "Le futur parcours de paiement Stripe devra eviter la conservation directe des numeros complets de carte bancaire par Djibyshop."],

            ["Droits",
             "Les utilisateurs disposent des droits prevus par la legislation applicable concernant leurs donnees personnelles."],

            ["Conservation",
             "Les durees de conservation et les bases juridiques doivent etre precisees avant la publication definitive."]
        ]
    },

    delivery: {
        title:"Politique de livraison",
        sections:[
            ["Destination",
             "Les destinations disponibles dependent des zones desservies par chaque vendeur."],

            ["Tarifs",
             "Les frais de livraison sont calcules avant la confirmation de la commande."],

            ["Delais",
             "Les delais annonces doivent etre communiques au client avant son engagement."],

            ["Suivi",
             "Le vendeur renseigne les informations de suivi lorsqu'elles sont disponibles."],

            ["Problemes de livraison",
             "Le client peut signaler une livraison manquante, incomplete ou endommagee."]
        ]
    },

    returns: {
        title:"Politique de retour et remboursement",
        sections:[
            ["Demandes",
             "Les demandes de retour, annulation et remboursement peuvent etre transmises depuis l'espace client."],

            ["Retractation",
             "Les consommateurs beneficient des droits de retractation applicables a leur situation, notamment du delai legal de quatorze jours lorsque le droit francais le prevoit."],

            ["Exceptions",
             "Les exceptions legales au droit de retractation doivent etre indiquees avant la commande lorsqu'elles sont applicables."],

            ["Garanties",
             "Les droits relatifs aux produits defectueux ou non conformes restent applicables."],

            ["Remboursement",
             "Les modalites et delais de remboursement doivent respecter les obligations legales applicables. Le moteur actuel fonctionne uniquement en simulation."]
        ]
    },

    sellers: {
        title:"Conditions applicables aux vendeurs",
        sections:[
            ["Inscription",
             "Le vendeur doit fournir les informations necessaires a son identification et a la verification de son activite."],

            ["Produits",
             "Le vendeur doit proposer des produits licites, conformes et decrits avec exactitude."],

            ["Commandes",
             "Le vendeur est responsable des obligations commerciales qui lui incombent."],

            ["Commissions",
             "Les commissions applicables doivent etre communiquees au vendeur avant son engagement."],

            ["Stripe Connect",
             "Les futurs versements dependent notamment de la verification du compte et de son eligibilite."],

            ["Suspension",
             "Les mesures de suspension doivent respecter les obligations contractuelles et legales applicables."]
        ]
    },

    prohibited: {
        title:"Produits interdits",
        sections:[
            ["Produits illicites",
             "La vente de produits interdits par la legislation applicable est interdite."],

            ["Contrefacons",
             "Les produits contrefaits, voles ou portant atteinte aux droits de propriete intellectuelle sont interdits."],

            ["Produits dangereux",
             "Les produits dangereux ou non conformes aux obligations de securite ne peuvent pas etre proposes."],

            ["Produits reglementes",
             "Les produits soumis a autorisation ne peuvent pas etre commercialises sans validation prealable de leur conformite."],

            ["Signalement",
             "Les utilisateurs peuvent signaler une offre suspecte a l'administration."]
        ]
    }
};

module.exports = {documents};
