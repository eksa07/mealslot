import { NextResponse } from "next/server";
import { requireApiRole } from "@/lib/auth";
import { logActivity } from "@/lib/services/activity";
import { parseDayAction, applyDayAction } from "@/lib/services/slots";

export const dynamic = "force-dynamic";

// Aksi untuk seluruh slot pada satu tanggal: close, open, atau delete_empty.
export async function POST(request) {
  const { user, error } = await requireApiRole(["pemilik"]);
  if (error) return error;
  try {
    const body = await request.json().catch(() => null);
    const parsed = parseDayAction(body);
    if (parsed.error) {
      return NextResponse.json({ message: parsed.error }, { status: 400 });
    }
    const res = await applyDayAction(parsed.data);
    await logActivity(
      user.id,
      `slot_day_${parsed.data.action}`,
      `Tanggal ${parsed.data.date}: ${res.affected} slot diproses`
    );
    return NextResponse.json(res);
  } catch (err) {
    console.error(err);
    return NextResponse.json({ message: "Gagal memproses slot." }, { status: 500 });
  }
}
