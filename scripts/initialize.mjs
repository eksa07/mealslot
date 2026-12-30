// Hanya untuk instalasi demo Railway. Jangan menyambung ke database operasional.
import mysql from "mysql2/promise";
import bcrypt from "bcryptjs";
import { readFile } from "node:fs/promises";
import { config } from "../src/lib/storage/cloud.mjs";

const env = process.env;
const updateOnce = env.DEMO_OWNER_UPDATE_ONCE === "yes";
const marker = "demo_owner_credentials_24e";

function ownerInput() {
  const email = (env.DEMO_OWNER_EMAIL || "").trim().toLowerCase();
  const password = env.DEMO_OWNER_PASSWORD || "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 150)
    throw new Error("Periksa DEMO_OWNER_EMAIL. Gunakan format email yang valid.");
  if (!password.trim() || Array.from(password).length < 8 || Buffer.byteLength(password) > 72)
    throw new Error("Periksa DEMO_OWNER_PASSWORD. Minimal 8 karakter dan maksimal 72 byte.");
  return { email, password };
}

// Dipanggil hanya pada database demo yang sudah terisi, dengan kunci inisialisasi.
async function updateExistingOwner(db) {
  await db.beginTransaction();
  try {
    const [done] = await db.execute("SELECT id FROM activity_logs WHERE action=? LIMIT 1", [marker]);
    if (done.length) {
      await db.rollback();
      console.log("Pembaruan pemilik demo sudah pernah dijalankan. Tidak ada perubahan.");
      return;
    }
    const { email, password } = ownerInput();
    const [owners] = await db.query("SELECT id, is_active FROM users WHERE role='pemilik' LIMIT 2 FOR UPDATE");
    if (owners.length !== 1 || Number(owners[0].is_active) !== 1)
      throw new Error("Periksa akun demo. Harus ada tepat satu pemilik dan akunnya aktif.");
    const id = owners[0].id;
    const [conflict] = await db.execute("SELECT id FROM users WHERE email=? AND id<>? LIMIT 1", [email, id]);
    if (conflict.length) throw new Error("Periksa DEMO_OWNER_EMAIL. Email sudah digunakan akun lain.");
    const hash = await bcrypt.hash(password, 12);
    const [change] = await db.execute(
      "UPDATE users SET email=?, password_hash=? WHERE id=? AND role='pemilik' AND is_active=1",
      [email, hash, id]
    );
    if (change.affectedRows !== 1) throw new Error("Periksa akun pemilik demo.");
    await db.execute(
      "INSERT INTO activity_logs(user_id, action, description) VALUES(?,?,?)",
      [id, marker, "Email dan password pemilik demo diperbarui sekali saat deployment."]
    );
    await db.commit();
    console.log("Email dan password pemilik demo berhasil diperbarui.");
  } catch (error) {
    await db.rollback().catch(() => {});
    if (error.code === "ER_DUP_ENTRY") throw new Error("Periksa DEMO_OWNER_EMAIL. Email sudah digunakan akun lain.");
    throw error;
  }
}

async function init() {
  if (env.MEALSLOT_DEMO !== "yes" || env.COOKIE_SECURE !== "true" ||
      env.MEDIA_DRIVER !== "cloudinary" || (env.JWT_SECRET || "").length < 32 ||
      ["DB_HOST","DB_USER","DB_PASSWORD","DB_NAME","DB_PORT"].some(k => !env[k]))
    throw new Error("Periksa variabel demo dan database.");
  config();
  const db=await mysql.createConnection({host:env.DB_HOST,port:Number(env.DB_PORT),
    database:env.DB_NAME,user:env.DB_USER,password:env.DB_PASSWORD,connectTimeout:15000});
  try {
    const [[lock]]=await db.query("SELECT GET_LOCK('mealslot_demo_initialize',20) AS ok");
    if (!lock.ok) throw new Error("Database sedang disiapkan.");
    const [tables]=await db.query("SHOW TABLES");
    if (!tables.length) {
      if (updateOnce) throw new Error("Periksa DB_NAME. Pembaruan dihentikan karena database kosong.");
      const {email, password} = ownerInput();
      const hash=await bcrypt.hash(password,12);
      const schema=await readFile(new URL("./demo-schema.sql",import.meta.url),"utf8");
      for (const stmt of schema.split(";").map(s=>s.trim()).filter(Boolean)) await db.query(stmt);
      await db.beginTransaction();
      await db.execute("INSERT INTO users(name,email,password_hash,role) VALUES ('Pemilik Demo',?,?,'pemilik')",[email,hash]);
      await db.query("INSERT INTO menus (name,price) VALUES ('Nasi Ayam Bakar',20000),('Mie Goreng Spesial',16000),('Es Teh Manis',5000)");
      await db.query("UPDATE restaurant_settings SET name='MealSlot Demo',delivery_enabled=0 WHERE id=1");
      await db.commit();
      console.log("Database demo siap. Hapus dua variabel DEMO_OWNER setelah login.");
    }
    await db.query("SELECT checked_in_at, table_number, no_show_at FROM reservations LIMIT 0");
    const [owners]=await db.query("SELECT id FROM users WHERE role='pemilik' AND is_active=1 LIMIT 1");
    if (!owners.length) throw new Error("Periksa database demo. Tidak ditemukan pemilik aktif.");
    if (updateOnce) await updateExistingOwner(db);
  } finally {await db.end();}
}
init().catch(e=>{
  console.error("Demo belum siap.",e.code || (e.message.startsWith("Periksa") ? e.message : "Periksa Cloudinary dan skema database. Jangan reset data lama."));
  process.exitCode=1;
});
