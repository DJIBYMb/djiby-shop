"use strict";

function policy(accountMax,ipMax,windowSeconds){

    return Object.freeze({

        accountMax,

        ipMax,

        windowSeconds

    });

}

module.exports=Object.freeze({

    login:policy(5,30,900),

    mfa_login:policy(5,30,900),

    password_reset:policy(3,20,3600),

    email_verification:policy(3,20,3600),

    mfa_enrollment:policy(5,20,900),

    mfa_confirmation:policy(5,30,900),

    password_change:policy(5,20,3600),

    registration:policy(3,10,3600)

});