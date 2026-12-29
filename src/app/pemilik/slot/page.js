import Link from "next/link";
import { requirePageRole } from "@/lib/auth";
import SlotManager from "@/components/SlotManager";

export const dynamic = "force-dynamic";

export default async function SlotPage() {
  await requirePageRole(["pemilik"]);

  return (
    <main className="container py-4">
      <div className="d-flex justify-content-between align-items-center mb-3">
        <h1 className="h3 mb-0">Kelola Slot Waktu</h1>
        <Link href="/pemilik" className="btn btn-outline-secondary btn-sm">Kembali</Link>
      </div>
      <SlotManager />
    </main>
  );
}
