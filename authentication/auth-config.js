"use strict";

module.exports=Object.freeze({

    issuer:"Djibyshop",

    verificationLifetime:86400,

    passwordResetLifetime:900,

    loginChallengeLifetime:300,

    enrollmentLifetime:600,

    sessionLifetime:86400,

    adminSessionLifetime:3600,

    maxChallengeAttempts:5,

    recoveryCodeCount:10,

    passwordMinLength:12,

    passwordMaxBytes:72,

    totpDigits:6,

    totpPeriod:30

});