import { requireApiRole } from "@/lib/auth";
import { ROLES } from "@/lib/constants";
import { OrderError } from "@/lib/services/orders";
import { advanceDelivery } from "@/lib/services/deliveries";
import { logActivity } from "@/lib/services/activity";

export const dynamic = "force-dynamic";

export async function PATCH(request, { params }) {
  const { user, error } = await requireApiRole([ROLES.KURIR]);
  if (error) return error;

  const id = Number((await params).id) || 0;
  const body = await request.json().catch(() => null);

  try {
    const result = await advanceDelivery(id, user.id, body?.status);
    await logActivity(user.id, "delivery_status", `Pesanan ${result.code}: ${result.status}`);
    return Response.json({ delivery: result });
  } catch (e) {
    if (e instanceof OrderError) return Response.json({ message: e.message }, { status: e.status });
    console.error(e);
    return Response.json({ message: "Terjadi kesalahan pada server." }, { status: 500 });
  }
}
