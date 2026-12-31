"use strict";

function escapeCell(value){

    let text=String(value ?? "");

    // Protection contre les formules CSV injectees.
    if(/^[\s]*[=+\-@]/.test(text) ||
       /^[\t\r\n]/.test(text)){

        text="'"+text;

    }

    return '"'+text.replace(/"/g,'""')+'"';

}

function createFinanceCSV(rows){

    const columns=[

        "id",
        "order_id",
        "product_id",
        "seller_id",
        "quantity",
        "unit_price",
        "gross",
        "commission",
        "seller_net",
        "currency",
        "fulfillment",
        "created_at"

    ];

    const lines=[columns.map(escapeCell).join(";")];

    for(const row of rows){

        lines.push(

            columns.map(column=>
                escapeCell(row[column])
            ).join(";")

        );

    }

    return "\uFEFF"+lines.join("\r\n");

}

module.exports={createFinanceCSV};