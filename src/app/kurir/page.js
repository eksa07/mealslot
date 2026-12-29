import { requirePageRole } from "@/lib/auth";
import { ROLES } from "@/lib/constants";
import { listCourierTasks } from "@/lib/services/deliveries";
import { getRestaurant } from "@/lib/services/restaurant";
import CourierTasks from "@/components/CourierTasks";
import AutoRefresh from "@/components/AutoRefresh";
import { Board, Stats } from "@/components/Dashboard";

export const dynamic = "force-dynamic";

export default async function CourierHome() {
  const user = await requirePageRole([ROLES.KURIR]);
  const [{ active, done }, restaurant] = await Promise.all([listCourierTasks(user.id), getRestaurant()]);
  const driving = active.filter(t => t.status === "diantar").length;
  return <Board restaurant={restaurant} title="Tugas pengiriman" eyebrow={user.name + " · Kurir"} narrow>
    <AutoRefresh seconds={15} />
    <Stats items={[["Tugas aktif",active.length],["Menunggu",active.length - driving],["Diantar",driving]]}/>
    {!restaurant.enabled.delivery && <p>Layanan antar sedang ditutup. Tugas yang sudah masuk tetap bisa diselesaikan.</p>}
    <CourierTasks active={active} done={done} />
  </Board>;
}
