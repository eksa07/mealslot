import mysql from "mysql2/promise";
import path from "node:path";
import { readFile } from "node:fs/promises";
import sharp from "sharp";
import { config, upload, destroy, isLocalKey, isCloudKey } from "../src/lib/storage/cloud.mjs";

const apply = process.argv.includes("--apply");
const env = process.env;
const folder = env.MENU_MEDIA_DIR || path.resolve(".mealslot-media");
async function run() {
  if (!path.isAbsolute(folder)) throw new Error("media");
  if (apply) {
    if (env.MEDIA_DRIVER !== "cloudinary") throw new Error("mode");
    config();
  }
  const db = await mysql.createConnection({host:env.DB_HOST || "localhost", user:env.DB_USER || "root",
    port:Number(env.DB_PORT || 3306),password:env.DB_PASSWORD || "",database:env.DB_NAME || "mealslot_db"});
  let total=0, failed=0, cloud=0;
  try {
    for (const [table,col] of [["menus","image_key"],["restaurant_settings","logo_key"]]) {
      const [rows] = await db.query("SELECT id, "+col+" AS photo FROM "+table+" WHERE "+col+" IS NOT NULL");
      for (const {id,photo} of rows) {
        if (!photo) continue;
        if (isCloudKey(photo)) {cloud++;continue;}
        try {
          if (!isLocalKey(photo)) throw new Error();
          const bytes = await readFile(path.join(folder,photo));
          const meta = await sharp(bytes,{ limitInputPixels:24000000 }).metadata();
          if (meta.format !== "webp") throw new Error();
          if (apply) {
            const next = await upload(bytes);
            const bump = table === "restaurant_settings" ? ", revision=revision+1" : "";
            const [result] = await db.execute("UPDATE "+table+" SET "+col+"=?"+bump+" WHERE id=? AND "+col+"=?",[next,id,photo]);
            if (result.affectedRows !== 1) {await destroy(next);throw new Error();}
          }
          total++;
        } catch {
          console.error(table+" #"+id+": belum dipindahkan. Periksa berkas, jaringan, kredensial dan data terbaru.");
          failed++;
        }
      }
    }
  } finally { await db.end(); }
  console.log(apply ? "Berhasil dipindahkan:" : "Foto lokal siap:",total,"| Sudah cloud:",cloud,"| Kendala:",failed);
  if (failed) process.exitCode=1;
}
run().catch(e => { console.error("Periksa .env.local, folder media dan koneksi database.", e.code || "");process.exitCode=1; });
