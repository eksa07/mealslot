import { query } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const rows = await query(
      "SELECT COUNT(*) AS total_tabel FROM information_schema.tables WHERE table_schema = ?",
      [process.env.DB_NAME || "mealslot_db"]
    );
    return Response.json({ ok: true, total_tabel: rows[0].total_tabel });
  } catch (e) {
    return Response.json({ ok: false, error: e.message }, { status: 500 });
  }
}
