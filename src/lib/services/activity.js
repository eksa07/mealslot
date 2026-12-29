import { query } from "@/lib/db";

// Mencatat aktivitas penting ke tabel activity_logs.
// Kegagalan mencatat log tidak boleh menggagalkan proses utama.
export async function logActivity(userId, action, description) {
  try {
    await query(
      "INSERT INTO activity_logs (user_id, action, description) VALUES (?, ?, ?)",
      [userId ?? null, action, description ?? null]
    );
  } catch (e) {
    console.error("Gagal mencatat log:", e.message);
  }
}
