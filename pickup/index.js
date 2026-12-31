
"use strict";

const migratePickup = require("./migrate-pickup");

const createSettingsService =
    require("./pickup-settings-service");

const createPickupService =
    require("./pickup-service");

function createPickup(db,secret){

    migratePickup(db);

    return Object.freeze({

        settings:createSettingsService(db),

        orders:createPickupService(db,secret)
    });
}

module.exports = {
    migratePickup,
    createPickup
};
