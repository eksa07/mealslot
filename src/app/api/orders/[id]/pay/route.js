import { requireApiRole } from "@/lib/auth";
import { ROLES } from "@/lib/constants";
import { isValidOutcome } from "@/lib/payment";
import { payOrder } from "@/lib/services/payments";
import { OrderError } from "@/lib/services/orders";
import { logActivity } from "@/lib/services/activity";

export const dynamic = "force-dynamic";

export async function POST(request, { params }) {
  const { user, error } = await requireApiRole([ROLES.PELANGGAN]);
  if (error) return error;

  const id = Number((await params).id);
  if (!Number.isInteger(id) || id < 1) {
    return Response.json({ message: "Pesanan tidak ditemukan." }, { status: 404 });
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ message: "Data tidak valid." }, { status: 400 });
  }
  if (!isValidOutcome(body?.result)) {
    return Response.json({ message: "Pilih hasil pembayaran." }, { status: 400 });
  }

  try {
    const payment = await payOrder(id, user.id, body.result);
    await logActivity(
      user.id,
      `payment_${payment.status}`,
      `Pembayaran ${payment.orderCode}: ${payment.status} (${payment.reference})`
    );
    return Response.json({ payment });
  } catch (e) {
    if (e instanceof OrderError) return Response.json({ message: e.message }, { status: e.status });
    console.error(e);
    return Response.json({ message: "Terjadi kesalahan pada server." }, { status: 500 });
  }
}
