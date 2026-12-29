// Satu definisi untuk validasi form dan server. Kursi harus diisi sendiri oleh pemilik.
export const reservationFields = [
  { key: "seat_capacity", label: "Kapasitas reservasi", unit: "kursi", hint: "Hitung hanya kursi yang bisa dijamin untuk reservasi.", min: 1, max: 99999, example: "30" },
  { key: "max_guests", label: "Maksimal tamu per pesanan", unit: "orang", hint: "Jumlah ini sudah termasuk pemesan.", min: 1, max: 99999, example: "8" },
  { key: "duration_minutes", label: "Durasi makan", unit: "menit", hint: "Dihitung sejak jam kedatangan yang dipilih.", min: 1, max: 1440 },
  { key: "hold_minutes", label: "Batas waktu pembayaran", unit: "menit", hint: "Kursi ditahan sementara sejak pesanan dibuat.", min: 1, max: 1440 },
  { key: "grace_minutes", label: "Toleransi terlambat", unit: "menit", hint: "Isi 0 jika tamu harus tiba tepat waktu.", min: 0, max: 1440 },
];

export function policyFromRow(row) {
  return {
    reservation_enabled: Boolean(Number(row.dine_in_enabled) && Number(row.reservation_enabled)),
    ...Object.fromEntries(reservationFields.map(({ key }) => [key, String(row[key] ?? "")])),
  };
}

export function policyProblem(policy, dineIn) {
  if (!policy.reservation_enabled) return "";
  if (!dineIn) return "Aktifkan layanan Makan di tempat sebelum mengatur reservasi.";
  for (const { key, label, min, max, unit } of reservationFields) {
    const raw = policy[key];
    if (typeof raw !== "string" || !/^\d+$/.test(raw) || Number(raw) < min || Number(raw) > max)
      return `${label} harus berupa bilangan bulat antara ${min} dan ${max} ${unit}.`;
  }
  if (Number(policy.max_guests) > Number(policy.seat_capacity))
    return "Maksimal tamu per pesanan tidak boleh melebihi kapasitas reservasi.";
  return "";
}
