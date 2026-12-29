import { requireApiRole } from "@/lib/auth";
import { ROLES, ORDER_STATUS } from "@/lib/constants";
import { OrderError } from "@/lib/services/orders";
import { changeOrderStatus } from "@/lib/services/orderAdmin";
import { logActivity } from "@/lib/services/activity";

export const dynamic = "force-dynamic";

export async function PATCH(request, { params }) {
  const { user, error } = await requireApiRole([ROLES.PEMILIK]);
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
  if (!Object.values(ORDER_STATUS).includes(body?.status)) {
    return Response.json({ message: "Status tidak valid." }, { status: 400 });
  }

  try {
    const result = await changeOrderStatus(id, body.status);
    await logActivity(user.id, "order_status", `Pesanan ${result.code}: ${result.from} -> ${result.to}`);
    return Response.json({ order: result });
  } catch (e) {
    if (e instanceof OrderError) return Response.json({ message: e.message }, { status: e.status });
    console.error(e);
    return Response.json({ message: "Terjadi kesalahan pada server." }, { status: 500 });
  }
}
