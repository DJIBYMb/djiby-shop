"use strict";

const installHttpSecurity=require("./http-security");
const installRequestLimits=require("./request-limits");
const {jsonGuard}=require("./validate-json");

function installBeforeParsing(app){

    installHttpSecurity(app);
    installRequestLimits(app);

}

function installAfterParsing(app){

    app.use("/api",jsonGuard);

}

module.exports={
    installBeforeParsing,
    installAfterParsing
};