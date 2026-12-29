import { requireApiRole } from "@/lib/auth";
import { ROLES } from "@/lib/constants";
import { parseSlotInput, updateSlot, deleteSlot } from "@/lib/services/slots";
import { logActivity } from "@/lib/services/activity";

export const dynamic = "force-dynamic";

async function readId(params) {
  const { id } = await params; // di Next.js 16, params berupa Promise
  const num = Number(id);
  return Number.isInteger(num) && num > 0 ? num : null;
}

export async function PUT(request, { params }) {
  const { user, error } = await requireApiRole([ROLES.PEMILIK]);
  if (error) return error;

  const id = await readId(params);
  if (!id) return Response.json({ message: "ID slot tidak valid." }, { status: 400 });

  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ message: "Data tidak valid." }, { status: 400 });
  }

  const parsed = parseSlotInput(body);
  if (parsed.error) return Response.json({ message: parsed.error }, { status: 400 });

  try {
    const res = await updateSlot(id, parsed.data);
    if (res.notFound) {
      return Response.json({ message: "Slot tidak ditemukan." }, { status: 404 });
    }
    if (res.hasOrders) {
      return Response.json({ message: "Jam sudah dipesan. Tutup slot ini dan buat jadwal baru." }, { status: 409 });
    }
    if (res.duplicate) {
      return Response.json(
        { message: "Slot dengan tanggal dan jam yang sama sudah ada." },
        { status: 409 }
      );
    }
    await logActivity(user.id, "slot_update", `Slot diubah: #${id}`);
    return Response.json({ slot: res.slot });
  } catch (e) {
    console.error(e);
    return Response.json({ message: "Terjadi kesalahan pada server." }, { status: 500 });
  }
}

export async function DELETE(_request, { params }) {
  const { user, error } = await requireApiRole([ROLES.PEMILIK]);
  if (error) return error;

  const id = await readId(params);
  if (!id) return Response.json({ message: "ID slot tidak valid." }, { status: 400 });

  try {
    const res = await deleteSlot(id);
    if (res.notFound) {
      return Response.json({ message: "Slot tidak ditemukan." }, { status: 404 });
    }
    if (res.hasOrders) {
      return Response.json(
        { message: "Slot ini sudah punya pesanan dan tidak bisa dihapus. Tutup saja slotnya." },
        { status: 409 }
      );
    }
    await logActivity(user.id, "slot_delete", `Slot dihapus: #${id}`);
    return Response.json({ ok: true });
  } catch (e) {
    console.error(e);
    return Response.json({ message: "Terjadi kesalahan pada server." }, { status: 500 });
  }
}
