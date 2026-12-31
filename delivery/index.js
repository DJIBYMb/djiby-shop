"use strict";

const migrateDelivery=require("./migrate-delivery");
const createAddressService=require("./address-service");
const createRateService=require("./rate-service");
const createQuoteService=require("./quote-service");

function createDelivery(db){

    migrateDelivery(db);

    return Object.freeze({

        addresses:createAddressService(db),
        rates:createRateService(db),
        quotes:createQuoteService(db)

    });

}

module.exports={
    migrateDelivery,
    createDelivery
};