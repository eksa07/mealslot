import { NextResponse } from "next/server";
import { getSession, requireApiRole } from "@/lib/auth";
import { logActivity } from "@/lib/services/activity";
import { listSlots, parseSlotInput, createSlot } from "@/lib/services/slots";

export const dynamic = "force-dynamic";

// Pemilik: slot mulai hari ini (tambahkan ?semua=1 untuk termasuk yang sudah lewat).
// Selain pemilik: hanya slot terbuka dan belum lewat.
export async function GET(request) {
  try {
    const user = await getSession();
    const isOwner = user?.role === "pemilik";
    const includePast = new URL(request.url).searchParams.get("semua") === "1";
    const slots = await listSlots({ onlyOpenUpcoming: !isOwner, includePast: isOwner && includePast });
    return NextResponse.json({ slots });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ message: "Gagal memuat slot." }, { status: 500 });
  }
}

export async function POST(request) {
  const { user, error } = await requireApiRole(["pemilik"]);
  if (error) return error;
  try {
    const body = await request.json().catch(() => null);
    const parsed = parseSlotInput(body);
    if (parsed.error) {
      return NextResponse.json({ message: parsed.error }, { status: 400 });
    }
    const res = await createSlot(parsed.data);
    if (res.duplicate) {
      return NextResponse.json(
        { message: "Slot dengan tanggal dan jam yang sama sudah ada." },
        { status: 409 }
      );
    }
    await logActivity(
      user.id,
      "slot_create",
      `Slot ${parsed.data.slot_date} ${parsed.data.slot_time} dibuat`
    );
    return NextResponse.json({ id: res.id }, { status: 201 });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ message: "Gagal membuat slot." }, { status: 500 });
  }
}
