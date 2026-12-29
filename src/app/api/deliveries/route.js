import { ownerAction } from "@/lib/apiHandler";
import { assignCourier } from "@/lib/services/couriers";
import { logActivity } from "@/lib/services/activity";

export const dynamic = "force-dynamic";

export const POST = (request) =>
  ownerAction(async (user) => {
    const body = await request.json();
    const result = await assignCourier({
      courierId: body?.courier_id, orderId: body?.order_id, slotId: body?.slot_id,
    });
    await logActivity(
      user.id, "delivery_assign",
      `${result.count} pesanan ditugaskan ke ${result.courier} (${body.order_id ? `pesanan #${body.order_id}` : `slot #${body.slot_id}`})`
    );
    return result;
  });
