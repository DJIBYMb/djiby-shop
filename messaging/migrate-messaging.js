
"use strict";

module.exports=function migrateMessaging(db){

    db.exec(
        "CREATE TABLE IF NOT EXISTS marketplace_conversations ("+
        "id INTEGER PRIMARY KEY AUTOINCREMENT,"+
        "buyer_id INTEGER NOT NULL REFERENCES marketplace_users(id),"+
        "seller_id INTEGER NOT NULL REFERENCES marketplace_sellers(id),"+
        "seller_user_id INTEGER NOT NULL REFERENCES marketplace_users(id),"+
        "shop_id INTEGER NOT NULL REFERENCES marketplace_shops(id),"+
        "product_id INTEGER REFERENCES marketplace_products(id),"+
        "order_item_id INTEGER REFERENCES marketplace_order_items(id),"+
        "context_key TEXT NOT NULL,"+
        "status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','closed')),"+
        "created_at INTEGER NOT NULL DEFAULT (unixepoch()),"+
        "updated_at INTEGER NOT NULL DEFAULT (unixepoch()),"+
        "CHECK(buyer_id<>seller_user_id),"+
        "UNIQUE(buyer_id,seller_id,context_key)"+
        ");"+

        "CREATE TABLE IF NOT EXISTS marketplace_messages ("+
        "id INTEGER PRIMARY KEY AUTOINCREMENT,"+
        "conversation_id INTEGER NOT NULL REFERENCES marketplace_conversations(id),"+
        "sender_id INTEGER NOT NULL REFERENCES marketplace_users(id),"+
        "body TEXT NOT NULL CHECK(length(body) BETWEEN 1 AND 2000),"+
        "client_key TEXT NOT NULL,"+
        "hidden INTEGER NOT NULL DEFAULT 0 CHECK(hidden IN (0,1)),"+
        "created_at INTEGER NOT NULL DEFAULT (unixepoch()),"+
        "UNIQUE(conversation_id,sender_id,client_key)"+
        ");"+

        "CREATE TABLE IF NOT EXISTS marketplace_message_reads ("+
        "conversation_id INTEGER NOT NULL REFERENCES marketplace_conversations(id),"+
        "user_id INTEGER NOT NULL REFERENCES marketplace_users(id),"+
        "last_message_id INTEGER NOT NULL DEFAULT 0,"+
        "updated_at INTEGER NOT NULL DEFAULT (unixepoch()),"+
        "PRIMARY KEY(conversation_id,user_id)"+
        ");"+

        "CREATE TABLE IF NOT EXISTS marketplace_message_blocks ("+
        "blocker_id INTEGER NOT NULL REFERENCES marketplace_users(id),"+
        "blocked_id INTEGER NOT NULL REFERENCES marketplace_users(id),"+
        "created_at INTEGER NOT NULL DEFAULT (unixepoch()),"+
        "CHECK(blocker_id<>blocked_id),"+
        "PRIMARY KEY(blocker_id,blocked_id)"+
        ");"+

        "CREATE TABLE IF NOT EXISTS marketplace_message_reports ("+
        "id INTEGER PRIMARY KEY AUTOINCREMENT,"+
        "message_id INTEGER NOT NULL REFERENCES marketplace_messages(id),"+
        "reporter_id INTEGER NOT NULL REFERENCES marketplace_users(id),"+
        "reason TEXT NOT NULL,"+
        "status TEXT NOT NULL DEFAULT 'pending' "+
        "CHECK(status IN ('pending','dismissed','resolved')),"+
        "admin_id INTEGER REFERENCES marketplace_users(id),"+
        "decision_reason TEXT,"+
        "created_at INTEGER NOT NULL DEFAULT (unixepoch()),"+
        "decided_at INTEGER,"+
        "UNIQUE(message_id,reporter_id)"+
        ");"+

        "CREATE INDEX IF NOT EXISTS idx_sunu_msg_conversation "+
        "ON marketplace_messages(conversation_id,id);"+

        "CREATE INDEX IF NOT EXISTS idx_sunu_msg_sender "+
        "ON marketplace_messages(sender_id,created_at);"+

        "CREATE INDEX IF NOT EXISTS idx_sunu_conv_buyer "+
        "ON marketplace_conversations(buyer_id,updated_at);"+

        "CREATE INDEX IF NOT EXISTS idx_sunu_conv_seller "+
        "ON marketplace_conversations(seller_user_id,updated_at);"+

        "CREATE INDEX IF NOT EXISTS idx_sunu_reports_status "+
        "ON marketplace_message_reports(status,id);"
    );
};
