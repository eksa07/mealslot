import { NextResponse } from "next/server";
import { requireApiRole } from "@/lib/auth";
import { logActivity } from "@/lib/services/activity";
import { parseGenerateInput, generateSlots } from "@/lib/services/slots";

export const dynamic = "force-dynamic";

// Membuat slot massal berdasarkan rentang tanggal, hari aktif, jam, dan interval.
export async function POST(request) {
  const { user, error } = await requireApiRole(["pemilik"]);
  if (error) return error;
  try {
    const body = await request.json().catch(() => null);
    const parsed = parseGenerateInput(body);
    if (parsed.error) {
      return NextResponse.json({ message: parsed.error }, { status: 400 });
    }
    const res = await generateSlots(parsed.data);
    await logActivity(
      user.id,
      "slot_generate",
      `Slot massal ${parsed.data.from} s/d ${parsed.data.to}: ${res.created} dibuat, ${res.skipped} dilewati`
    );
    return NextResponse.json(res);
  } catch (err) {
    console.error(err);
    return NextResponse.json({ message: "Gagal membuat slot massal." }, { status: 500 });
  }
}
