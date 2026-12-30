import Link from "next/link";
import { requirePageRole } from "@/lib/auth";
import { nowJakarta } from "@/lib/time";
import { getRestaurant } from "@/lib/services/restaurant";
import { ensureSchedule } from "@/lib/services/weeklySchedule";
import { query } from "@/lib/db";
import { plusDays, windowDays } from "@/lib/serviceHours";
import { Board } from "@/components/Dashboard";
import ServiceHours from "@/components/ServiceHours";
import s from "@/components/Dashboard.module.css";

export const dynamic = "force-dynamic";

export default async function SlotPage() {
  await requirePageRole(["pemilik"]);
  const [restaurant, state] = await Promise.all([getRestaurant(), ensureSchedule()]);
  const {date,datetime} = nowJakarta();
  const rows = await query(
    `SELECT slot_date,slot_time,is_open,
       (SELECT COUNT(*) FROM orders o WHERE o.slot_id=s.id AND o.status NOT IN ('dibatalkan','selesai')) AS orders
     FROM time_slots s WHERE slot_date BETWEEN ? AND ? AND TIMESTAMP(slot_date,slot_time)>?
     ORDER BY slot_date,slot_time`,[date, plusDays(date,windowDays-1),datetime]);
  return <Board restaurant={restaurant} eyebrow="Pemilik · WIB" title="Jadwal layanan"
    action={<Link className={s.back} href="/pemilik">← Dashboard</Link>}>
    <ServiceHours key={date} initial={state} today={date} rows={rows}/>
  </Board>;
}
