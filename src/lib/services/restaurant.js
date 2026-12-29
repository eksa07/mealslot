import { policyFromRow } from "@/lib/reservationPolicy";
import { cache } from "react";
import { query } from "@/lib/db";
import { restaurant as defaults } from "@/lib/config";
import { services, accent } from "@/lib/restaurantOptions";

export function enabledServices(row) {
  return Object.fromEntries(services.map(({ key }) => [key, Number(row[key + "_enabled"]) === 1]));
}

// Satu pembacaan per permintaan render, tanpa cache lintas pengguna.
export const getRestaurant = cache(async () => {
  const [row] = await query("SELECT * FROM restaurant_settings WHERE id = 1");
  if (!row) throw new Error("Jalankan migrasi 004_restaurant_settings.sql.");
  const raw = row.color ?? defaults.color;
  const color = /^#[a-f0-9]{6}$/i.test(raw) ? raw : "#0d6efd";
  return {
    name: row.name ?? defaults.name, address: row.address ?? defaults.address,
    phone: row.phone ?? defaults.phone, hours: row.hours ?? defaults.hours,
    color, accent: accent(color),
    logo: row.logo_key == null ? defaults.logo : row.logo_key ? "/api/menu-images/" + row.logo_key : "",
    reservation: policyFromRow(row), enabled: enabledServices(row), revision: row.revision,
  };
});
