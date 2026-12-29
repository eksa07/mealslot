import mysql from "mysql2/promise";

// Pool dipakai ulang saat hot-reload agar koneksi tidak menumpuk di mode dev.
const globalForDb = globalThis;

export const pool =
  globalForDb.__mealslotPool ??
  mysql.createPool({
    host: process.env.DB_HOST || "localhost",
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD || "",
    database: process.env.DB_NAME || "mealslot_db",
    waitForConnections: true,
    connectionLimit: 5,
    maxIdle: 1,
    idleTimeout: 30000,
    dateStrings: true, // DATE/DATETIME dikembalikan sebagai teks, aman untuk JSON
  });

if (process.env.NODE_ENV !== "production") {
  globalForDb.__mealslotPool = pool;
}

// Selalu pakai placeholder (?) agar aman dari SQL Injection.
export async function query(sql, params = []) {
  const [rows] = await pool.execute(sql, params);
  return rows;
}
