import { ownerAction } from "@/lib/apiHandler";
import { updateCourier } from "@/lib/services/couriers";
import { logActivity } from "@/lib/services/activity";

export const dynamic = "force-dynamic";

export const PATCH = (request, { params }) =>
  ownerAction(async (user) => {
    const note = await updateCourier(Number((await params).id) || 0, await request.json());
    await logActivity(user.id, "courier_update", note);
    return { ok: true };
  });
