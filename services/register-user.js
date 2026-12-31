const bcrypt = require("bcryptjs");

async function registerUser(db, data) {
    const first = String(data.firstName || "").trim();
    const last = String(data.lastName || "").trim();
    const email = String(data.email || "").trim().toLowerCase();
    const password = data.password;

    if (!first || !last || first.length > 80 || last.length > 80)
        throw new Error("Nom ou prenom invalide");

    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
        throw new Error("Email invalide");

    if (typeof password !== "string" ||
        password.length < 12 ||
        Buffer.byteLength(password) > 72)
        throw new Error("Mot de passe : minimum 12 caracteres, maximum 72 octets");

    if (password !== data.confirmPassword)
        throw new Error("Confirmation incorrecte");

    const hash = await bcrypt.hash(password, 12);

    return db.transaction(() => {
        const result = db.prepare(`
            INSERT INTO marketplace_users
            (first_name,last_name,email,password_hash)
            VALUES (?,?,?,?)
        `).run(first,last,email,hash);

        const id = Number(result.lastInsertRowid);

        db.prepare(`
            INSERT INTO marketplace_audit_logs
            (user_id,action,target_type,target_id)
            VALUES (?,'USER_REGISTERED','user',?)
        `).run(id,id);

        return {id,firstName:first,lastName:last,email};
    })();
}

module.exports = {registerUser};