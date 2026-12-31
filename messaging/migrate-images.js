
"use strict";

module.exports=function migrateImages(db){

    db.exec(
        "CREATE TABLE IF NOT EXISTS marketplace_message_images ("+
        "id INTEGER PRIMARY KEY AUTOINCREMENT,"+
        "message_id INTEGER NOT NULL UNIQUE "+
        "REFERENCES marketplace_messages(id),"+
        "mime_type TEXT NOT NULL "+
        "CHECK(mime_type IN ('image/jpeg','image/png')),"+
        "size INTEGER NOT NULL CHECK(size BETWEEN 1 AND 2097152),"+
        "sha256 TEXT NOT NULL,"+
        "content BLOB NOT NULL,"+
        "created_at INTEGER NOT NULL DEFAULT (unixepoch()),"+
        "CHECK(length(content)=size)"+
        ");"
    );
};
