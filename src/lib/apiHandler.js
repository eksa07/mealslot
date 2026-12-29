// Kerangka API khusus pemilik: cek peran, jalankan, ubah error menjadi pesan.
import { requireApiRole } from "@/lib/auth";
import { ROLES } from "@/lib/constants";
import { OrderError } from "@/lib/services/orders";

export async function ownerAction(task) {
  const { user, error } = await requireApiRole([ROLES.PEMILIK]);
  if (error) return error;
  try {
    return Response.json(await task(user));
  } catch (e) {
    if (e instanceof OrderError) return Response.json({ message: e.message }, { status: e.status });
    if (e instanceof SyntaxError) return Response.json({ message: "Data tidak valid." }, { status: 400 });
    console.error(e);
    return Response.json({ message: "Terjadi kesalahan pada server." }, { status: 500 });
  }
}
