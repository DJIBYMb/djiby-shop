"use strict";

const nodemailer=require("nodemailer");

function createTestMailer(){

    const transport=nodemailer.createTransport({

        streamTransport:true,

        buffer:true,

        newline:"unix"

    });

    async function send(to,subject,text){

        if(typeof to!=="string" ||
           to.length>254 ||
           !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)){

            throw new Error("Email invalide");

        }

        const result=await transport.sendMail({

            from:"no-reply@example.invalid",

            to,

            subject,

            text

        });

        if(!result.message){

            throw new Error("Email simule invalide");

        }

        return {

            simulated:true,

            accepted:true

        };

    }

    return {

        sendVerification(to,token){

            return send(

                to,

                "Verification Djibyshop",

                "Votre jeton de verification : "+token

            );

        },

        sendPasswordReset(to,token){

            return send(

                to,

                "Reinitialisation Djibyshop",

                "Votre jeton temporaire : "+token

            );

        }

    };

}

module.exports={createTestMailer};