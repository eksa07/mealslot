import Link from "next/link";
import { requirePageRole } from "@/lib/auth";
import { ROLES } from "@/lib/constants";
import { listCouriers } from "@/lib/services/couriers";
import CourierManager from "@/components/CourierManager";

export const dynamic = "force-dynamic";

export default async function CourierPage() {
  await requirePageRole([ROLES.PEMILIK]);
  const couriers = (await listCouriers()).map((c) => ({
    ...c, is_active: Boolean(c.is_active), active_tasks: Number(c.active_tasks),
  }));

  return (
    <main className="container py-4">
      <div className="d-flex justify-content-between align-items-center mb-3">
        <h1 className="h3 mb-0">Kurir</h1>
        <Link href="/pemilik" className="btn btn-outline-secondary btn-sm">Kembali</Link>
      </div>
      <CourierManager couriers={couriers} />
    </main>
  );
}
