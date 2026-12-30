import { getBanner } from "@/lib/services/banner";
import { openingInfo } from "@/lib/services/nextSlot";
import Link from "next/link";
import { requirePageRole } from "@/lib/auth";
import { getRestaurant } from "@/lib/services/restaurant";
import SettingsForm from "@/components/SettingsForm";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  await requirePageRole(["pemilik"]);
  const [initial, banner, status] = await Promise.all([getRestaurant(), getBanner(), openingInfo()]);
  return (
    <main className="container py-4" style={{ maxWidth: 1060 }}>
      <Link href="/pemilik" className="text-secondary">← Dashboard pemilik</Link>
      <h1 className="h3 fw-bold mt-3 mb-4">Pengaturan restoran</h1>
      <SettingsForm initial={{ ...initial, banner }} status={status} />
    </main>
  );
}
