"use strict";

const express=require("express");

const {
    createFinanceService
}=require("./finance-service");

const {
    createFinanceCSV
}=require("./finance-export");

const {
    createRequireAdmin
}=require("../authentication/middleware/require-admin");

function createFinanceRouter(db){

    const router=express.Router();

    const service=createFinanceService(db);

    const requireAdmin=createRequireAdmin(db);

    const permission=requireAdmin("orders.read");

    router.use((req,res,next)=>{

        res.setHeader("Cache-Control","no-store");

        next();

    });

    router.get("/summary",permission,(req,res)=>{

        res.json({

            currencies:service.summary(),

            simulated:true

        });

    });

    router.get("/transactions",permission,(req,res)=>{

        const limit=req.query.limit===undefined
            ? 100
            : Number(req.query.limit);

        const before=req.query.before===undefined
            ? null
            : Number(req.query.before);

        if(!Number.isSafeInteger(limit) ||
           limit<1 || limit>500 ||
           (before!==null &&
            (!Number.isSafeInteger(before) || before<1))){

            return res.status(400).json({
                error:"Pagination invalide"
            });

        }

        const rows=service.transactions(limit,before);

        res.json({

            transactions:rows,

            nextBefore:rows.length===limit
                ? rows[rows.length-1].id
                : null,

            simulated:true

        });

    });

    router.get(
        "/seller-balances",
        permission,
        (req,res)=>{

            res.json({

                balances:service.sellerBalances(),

                simulated:true

            });

        }
    );

    router.get(
        "/export/transactions",
        permission,
        (req,res)=>{

            const rows=service.transactions(500);

            const csv=createFinanceCSV(rows);

            res.setHeader(
                "Content-Type",
                "text/csv; charset=utf-8"
            );

            res.setHeader(
                "Content-Disposition",
                'attachment; filename="djibyshop-transactions-simulation.csv"'
            );

            res.send(csv);

        }
    );

    return router;

}

module.exports={createFinanceRouter};