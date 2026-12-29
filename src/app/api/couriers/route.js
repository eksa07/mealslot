import { ownerAction } from "@/lib/apiHandler";
import { listCouriers, createCourier } from "@/lib/services/couriers";
import { logActivity } from "@/lib/services/activity";

export const dynamic = "force-dynamic";

export const GET = () => ownerAction(async () => ({ couriers: await listCouriers() }));

export const POST = (request) =>
  ownerAction(async (user) => {
    const email = await createCourier(await request.json());
    await logActivity(user.id, "courier_create", `Kurir baru: ${email}`);
    return { ok: true };
  });
