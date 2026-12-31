"use strict";

const {
    createFinanceRouter
}=require("./finance-routes");

function installFinance(app,db){

    app.use(
        "/api/v3/admin/finance",
        createFinanceRouter(db)
    );

}

module.exports={installFinance};