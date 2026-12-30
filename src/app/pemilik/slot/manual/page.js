import Link from "next/link";
import { requirePageRole } from "@/lib/auth";
import SlotManager from "@/components/SlotManager";

export const dynamic = "force-dynamic";

export default async function SlotPage() {
  await requirePageRole(["pemilik"]);

  return (
    <main className="container py-4">
      <div className="d-flex justify-content-between align-items-center mb-3">
        <h1 className="h3 mb-0">Pengaturan manual</h1>
        <Link href="/pemilik/slot" className="btn btn-outline-secondary btn-sm">Jadwal layanan</Link>
      </div>
      <p>Jam manual hanya berlaku di dalam hari dan jam buka yang aktif di Jadwal layanan. Perubahan di sini mengatur pilihan waktu layanan, bukan kapan pelanggan bisa checkout.</p>
      <SlotManager />
    </main>
  );
}
