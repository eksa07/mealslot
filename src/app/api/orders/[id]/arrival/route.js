import { requireApiRole } from "@/lib/auth";
import { ROLES } from "@/lib/constants";
import { logActivity } from "@/lib/services/activity";
import { OrderError } from "@/lib/services/orders";
import { recordArrival } from "@/lib/services/arrivals";

export async function PATCH(request, { params }) {
  const { user, error } = await requireApiRole([ROLES.PEMILIK]);
  if (error) return error;
  const id = Number((await params).id);
  const data = await request.json().catch(() => null);
  if (!Number.isSafeInteger(id) || id < 1 || !data)
    return Response.json({ message: "Permintaan tidak valid." }, { status: 400 });
  try {
    const arrival = await recordArrival(id, data);
    await logActivity(user.id, arrival.action, "Reservasi " + arrival.code);
    return Response.json({ arrival });
  } catch (e) {
    if (e instanceof OrderError) return Response.json({ message: e.message }, { status: e.status });
    console.error("Gagal menyimpan kedatangan", e.code);
    return Response.json({ message: "Kedatangan belum tersimpan. Coba lagi." }, { status: 500 });
  }
}
