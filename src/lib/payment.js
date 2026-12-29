// Lapisan pembayaran SIMULASI. Tidak ada uang yang berpindah.
// Kalau kelak memakai Payment API nyata, cukup ganti isi berkas ini.
import { randomBytes } from "crypto";
import { PAYMENT_STATUS } from "@/lib/constants";

export const PAYMENT_METHOD = "simulasi";

// outcome = hasil yang dipilih pelanggan lewat tombol simulasi
export async function chargePayment({ outcome }) {
  return {
    status: outcome,
    reference: `SIM-${randomBytes(6).toString("hex").toUpperCase()}`,
  };
}

export function isValidOutcome(value) {
  return Object.values(PAYMENT_STATUS).includes(value);
}
