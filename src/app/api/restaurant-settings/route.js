import { prepareBanner, writeBanner } from "@/lib/services/banner";
import { reservationFields, policyProblem, policyFromRow } from "@/lib/reservationPolicy";
import { requireApiRole } from "@/lib/auth";
import { pool } from "@/lib/db";
import { fields, services } from "@/lib/restaurantOptions";
import { logActivity } from "@/lib/services/activity";
import { readMenu, savePhoto, discardPhoto, MenuError } from "@/lib/services/menuPhotos";

export const runtime = "nodejs";

export async function PUT(request) {
  const { user, error } = await requireApiRole(["pemilik"]);
  if (error) return error;
  let conn, fresh, previous, freshBanner, committing = false;
  try {
    // Gunakan pembatas ukuran dan konversi WebP yang sama dengan foto menu.
    const { input, file, remove } = await readMenu(request, 2);
    const values = {};
    for (const { key, label, max } of fields) {
      if (typeof input?.[key] !== "string" || input[key].trim().length > max)
        throw new MenuError(label + " tidak valid.");
      values[key] = input[key].trim();
    }
    if (!values.name) throw new MenuError("Nama restoran wajib diisi.");
    if (typeof input.color !== "string" || !/^#[a-f0-9]{6}$/i.test(input.color))
      throw new MenuError("Warna harus berupa kode seperti #165B48.");
    const flags = {};
    for (const { key } of services) {
      if (!["0", "1"].includes(input[key])) throw new MenuError("Pengaturan layanan tidak lengkap.");
      flags[key] = Number(input[key]);
    }
    if (!Object.values(flags).some(Boolean)) throw new MenuError("Aktifkan minimal satu layanan.");
    const touched = input.reservation_enabled !== undefined;
    if (touched && !["0", "1"].includes(input.reservation_enabled))
      throw new MenuError("Pilihan reservasi tidak valid.");
    const candidate = { ...input, reservation_enabled: input.reservation_enabled === "1" };
    const problem = policyProblem(candidate, flags.dine_in);
    if (problem) throw new MenuError(problem);
    const banner = await prepareBanner(input);
    if (banner?.file) freshBanner = await savePhoto(banner.file);
    if (file) fresh = await savePhoto(file);
    conn = await pool.getConnection();
    await conn.beginTransaction();
    const [[row]] = await conn.execute("SELECT * FROM restaurant_settings WHERE id = 1 FOR UPDATE");
    if (!row || String(row.revision) !== input.revision)
      throw new MenuError("Pengaturan berubah di perangkat lain. Muat ulang sebelum menyimpan.", 409);
    if (row.reservation_enabled === undefined)
      throw new MenuError("Jalankan migrasi 006_reservation_settings.sql terlebih dahulu.", 503);
    // Form lama tetap boleh memperbarui profil. Menonaktifkan layanan tidak menghapus batas yang tersimpan.
    const active = flags.dine_in && (touched ? candidate.reservation_enabled : Number(row.reservation_enabled));
    const policy = { reservation_enabled: Number(active) };
    for (const { key } of reservationFields) {
      policy[key] = active && touched ? Number(input[key]) : row[key];
    }
    previous = row.logo_key;
    const logo = fresh || (remove ? "" : previous);
    await conn.execute(
      `UPDATE restaurant_settings SET name=?, phone=?, address=?, hours=?, color=?, logo_key=?,
       pickup_enabled=?, dine_in_enabled=?, delivery_enabled=?,
       reservation_enabled=?, seat_capacity=?, max_guests=?, duration_minutes=?,
       hold_minutes=?, grace_minutes=?, revision=revision+1 WHERE id=1`,
      [values.name, values.phone, values.address, values.hours, input.color, logo,
        flags.pickup, flags.dine_in, flags.delivery, policy.reservation_enabled,
        policy.seat_capacity, policy.max_guests, policy.duration_minutes, policy.hold_minutes, policy.grace_minutes]
    );
    const updated = banner ? await writeBanner(conn, banner, freshBanner) : null;
    committing = true;
    await conn.commit();
    conn.release();
    conn = null;
    if (updated?.obsolete) await discardPhoto(updated.obsolete);
    if (previous && previous !== logo) await discardPhoto(previous);
    await logActivity(user.id, "restaurant_update", `Profil dan layanan diperbarui. Reservasi: ${active ? "aktif" : "nonaktif"}`);
    return Response.json({ banner: updated?.data, reservation: policyFromRow({ ...policy, dine_in_enabled: flags.dine_in }), revision: row.revision + 1,
      logo: logo == null ? null : logo ? "/api/menu-images/" + logo : "" });
  } catch (e) {
    if (conn) await conn.rollback().catch(() => {});
    if (!committing) await Promise.all([discardPhoto(fresh), discardPhoto(freshBanner)]);
    if (e instanceof MenuError) return Response.json({ message: e.message }, { status: e.status });
    console.error("Pengaturan restoran:", e.code || e.name);
    return Response.json({ message: "Gagal menyimpan pengaturan. Muat ulang dan coba lagi." }, { status: 500 });
  } finally {
    conn?.release();
  }
}
