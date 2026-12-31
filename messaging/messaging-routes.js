
"use strict";

const createMessaging=require("./messaging-service");

const {createRequireAdmin}=require(
    "../authentication/middleware/require-admin"
);

const {createRequireRecentMfa}=require(
    "../authentication/middleware/require-recent-mfa"
);

module.exports=function installMessaging({app,db,auth}){

    const service=createMessaging(db);

    const admin=createRequireAdmin(db)("admins.manage");
    const recentMfa=createRequireRecentMfa(db);

    const prefix="/api/v3/messaging";

    function wrap(fn,status=200){

        return (req,res,next)=>{

            try{

                res.status(status).json(fn(req));

            }catch(error){

                if([400,403,404,409,429].includes(error.status))
                    return res.status(error.status).json({
                        error:error.message
                    });

                next(error);
            }
        };
    }

    function id(req){
        return Number(req.params.id);
    }

    function before(req){

        return req.query.before===undefined
            ? undefined
            : Number(req.query.before);
    }

    app.post(prefix+"/conversations",auth,wrap(req=>
        service.start(req.user.id,req.body),201
    ));

    app.get(prefix+"/conversations",auth,wrap(req=>
        service.list(req.user.id,before(req))
    ));

    app.get(prefix+"/conversations/:id",auth,wrap(req=>
        service.details(req.user.id,id(req),before(req))
    ));

    app.post(prefix+"/conversations/:id/messages",auth,wrap(req=>
        service.send(req.user.id,id(req),req.body),201
    ));

    app.put(prefix+"/conversations/:id/read",auth,wrap(req=>
        service.markRead(
            req.user.id,id(req),req.body.messageId
        )
    ));

    app.put(prefix+"/conversations/:id/block",auth,wrap(req=>
        service.setBlock(
            req.user.id,id(req),req.body.enabled
        )
    ));

    app.post(prefix+"/conversations/:id/report",auth,wrap(req=>
        service.report(
            req.user.id,id(req),
            req.body.messageId,req.body.reason
        ),201
    ));

    app.get("/api/v3/admin/messaging/reports",admin,wrap(()=>
        service.adminReports()
    ));

    app.patch(
        "/api/v3/admin/messaging/reports/:id",
        admin,recentMfa,
        wrap(req=>service.decide(
            req.marketplaceAdmin.userId,id(req),req.body
        ))
    );
};
