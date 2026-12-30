import Link from "next/link";
import { requirePageRole } from "@/lib/auth";
import { listCategories } from "@/lib/services/categories";
import { listMenus } from "@/lib/services/menus";
import MenuManager from "@/components/MenuManager";

export const dynamic = "force-dynamic";

export default async function MenuPage() {
  await requirePageRole(["pemilik"]);
  const [menus, categories] = await Promise.all([listMenus(), listCategories()]);

  return (
    <main className="container py-4">
      <div className="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
        <h1 className="h3 mb-0 me-auto">Kelola Menu</h1>
        <Link href="/pemilik/menu/katalog" className="btn btn-primary btn-sm">Ekspor / Impor katalog</Link>
        <Link href="/pemilik" className="btn btn-outline-secondary btn-sm">Kembali</Link>
      </div>
      <MenuManager initialCategories={categories} initialMenus={menus} />
    </main>
  );
}
