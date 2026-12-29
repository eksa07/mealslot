import { query } from "@/lib/db";
import { nowJakarta } from "@/lib/time";

export async function nextSlot() {
  const { datetime } = nowJakarta();
  const [slot] = await query(
    `SELECT slot_date, slot_time FROM time_slots
     WHERE is_open = 1 AND TIMESTAMP(slot_date, slot_time) > ?
     ORDER BY slot_date, slot_time LIMIT 1`,
    [datetime]
  );
  return slot ?? null;
}
