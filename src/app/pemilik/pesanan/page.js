import s from "@/components/Dashboard.module.css";
import Link from "next/link";
import { requirePageRole } from "@/lib/auth";
import { ROLES } from "@/lib/constants";
import { listOrdersBySlot } from "@/lib/services/orderAdmin";
import { listCouriers } from "@/lib/services/couriers";
import OrderManager from "@/components/OrderManager";

export const dynamic = "force-dynamic";

export default async function OwnerOrdersPage() {
  await requirePageRole([ROLES.PEMILIK]);
  const slots = await listOrdersBySlot();
  const couriers = (await listCouriers()).filter((c) => c.is_active).map((c) => ({ id: c.id, name: c.name }));

  return (
    <main className={s.page}><div className={s.wrap + " " + s.manage}>
      <div className="d-flex justify-content-between align-items-center mb-3">
        <h1 className="h3 mb-0">Pesanan per Slot</h1>
        <Link href="/pemilik" className="btn btn-outline-secondary btn-sm">Kembali</Link>
      </div>
      <p className={s.muted}>Jam dalam WIB. Muat ulang untuk melihat pesanan terbaru dan memperbarui batas kedatangan.</p>
      <OrderManager initialSlots={slots} couriers={couriers} />
    </div></main>
  );
}
