import { query } from "@/lib/db";
export const dynamic = "force-dynamic";
export async function GET() {
  try {
    const rows = await query("SELECT id FROM restaurant_settings WHERE id=1");
    if (rows.length) return Response.json({ ready:true });
  } catch { /* Jangan tampilkan konfigurasi koneksi. */ }
  return Response.json({ready:false},{status:503});
}
