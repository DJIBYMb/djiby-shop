"use strict";

module.exports = Object.freeze({

    generalWindowMs: 60 * 1000,
    generalMax: 300,

    loginWindowMs: 15 * 60 * 1000,
    loginMax: 15,

    registerWindowMs: 60 * 60 * 1000,
    registerMax: 10,

    adminWindowMs: 15 * 60 * 1000,
    adminMax: 20,

    checkoutWindowMs: 60 * 1000,
    checkoutMax: 30,

    withdrawalWindowMs: 60 * 60 * 1000,
    withdrawalMax: 20,

    uploadWindowMs: 60 * 1000,
    uploadMax: 10,

    maxImageBytes: 5 * 1024 * 1024,
    maxImagePixels: 16000000,
    maxImageDimension: 2400,
    maxImageOutputBytes: 5 * 1024 * 1024,
    imageQuality: 85,
    maxConcurrentImages: 2,

    maxJsonDepth: 10,
    maxJsonNodes: 2000

});