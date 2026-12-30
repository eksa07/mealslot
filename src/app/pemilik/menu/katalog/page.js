import Link from "next/link";
import { requirePageRole } from "@/lib/auth";
import CatalogTransfer from "@/components/CatalogTransfer";

export default async function CatalogPage() {
  await requirePageRole(["pemilik"]);
  return (
    <main className="container py-4" style={{maxWidth:980}}>
      <Link href="/pemilik/menu" prefetch={false}>← Kelola Menu</Link>
      <h1 className="h3 mt-3">Pindahkan katalog</h1>
      <p className="text-body-secondary">Salin menu dan kategori antarrestoran. Akun, pesanan, logo, dan pengaturan restoran tetap terpisah.</p>
      <CatalogTransfer />
    </main>
  );
}
