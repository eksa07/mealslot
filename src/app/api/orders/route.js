import { requireApiRole } from "@/lib/auth";
import { ROLES } from "@/lib/constants";
import { createOrder, parseOrderInput, OrderError } from "@/lib/services/orders";
import { listOrdersBySlot } from "@/lib/services/orderAdmin";
import { logActivity } from "@/lib/services/activity";

export const dynamic = "force-dynamic";

// Pemilik: pesanan dikelompokkan per slot. ?semua=1 ikut menampilkan yang selesai dan dibatalkan.
export async function GET(request) {
  const { error } = await requireApiRole([ROLES.PEMILIK]);
  if (error) return error;

  try {
    const includeFinished = new URL(request.url).searchParams.get("semua") === "1";
    return Response.json({ slots: await listOrdersBySlot({ includeFinished }) });
  } catch (e) {
    console.error(e);
    return Response.json({ message: "Terjadi kesalahan pada server." }, { status: 500 });
  }
}

export async function POST(request) {
  const { user, error } = await requireApiRole([ROLES.PELANGGAN]);
  if (error) return error;

  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ message: "Data tidak valid." }, { status: 400 });
  }

  const parsed = parseOrderInput(body);
  if (parsed.error) return Response.json({ message: parsed.error }, { status: 400 });

  try {
    const order = await createOrder(user.id, parsed.data);
    await logActivity(user.id, "order_create", `Pesanan #${order.id} dibuat`);
    return Response.json({ order }, { status: 201 });
  } catch (e) {
    if (e instanceof OrderError) return Response.json({ message: e.message }, { status: e.status });
    console.error(e);
    return Response.json({ message: "Terjadi kesalahan pada server." }, { status: 500 });
  }
}
