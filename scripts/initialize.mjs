// Hanya untuk instalasi demo Railway. Jangan menyambung ke database operasional.
import mysql from "mysql2/promise";
import bcrypt from "bcryptjs";
import { readFile } from "node:fs/promises";
import { config } from "../src/lib/storage/cloud.mjs";

const env=process.env;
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
      const email=(env.DEMO_OWNER_EMAIL || "").trim().toLowerCase();
      const password=env.DEMO_OWNER_PASSWORD || "";
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length>150 ||
          !password.trim() || Array.from(password).length<8 || Buffer.byteLength(password)>72)
        throw new Error("Periksa email dan password pemilik demo. Gunakan minimal 8 karakter dan maksimal 72 byte.");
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
    if (!owners.length) throw new Error("Database belum lengkap. Tidak menimpa data.");
  } finally {await db.end();}
}
init().catch(e=>{
  console.error("Demo belum siap.",e.code || (e.message.startsWith("Periksa") ? e.message : "Periksa Cloudinary dan skema database. Jangan reset data lama."));
  process.exitCode=1;
});
