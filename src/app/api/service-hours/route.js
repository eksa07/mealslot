import { requireApiRole } from "@/lib/auth";
import { setSchedule, ScheduleError } from "@/lib/services/weeklySchedule";
import { logActivity } from "@/lib/services/activity";

export async function POST(request) {
  const {user,error} = await requireApiRole(["pemilik"]);
  if (error) return error;
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json" ||
      request.headers.get("sec-fetch-site")==="cross-site")
    return Response.json({message:"Gunakan halaman Jadwal layanan."},{status:403});
  const input = await request.json().catch(()=>null);
  try {
    const saved = await setSchedule(input);
    const labels={save:"Jadwal mingguan disimpan",stop:"Jadwal otomatis dimatikan",
      pause:"Pemesanan dijeda",resume:"Jeda pemesanan diakhiri"};
    await logActivity(user.id, "service_hours", labels[input.action] ?? input.action+" "+input.date);
    return Response.json({saved});
  } catch (e) {
    if (e instanceof ScheduleError) return Response.json({message:e.message},{status:400});
    console.error("Jadwal layanan:", e.code || e.name);
    return Response.json({message:"Jadwal gagal disimpan. Cek koneksi dan izin database, lalu muat ulang."},{status:500});
  }
}
