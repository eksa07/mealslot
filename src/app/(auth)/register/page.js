import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { ROLE_HOME } from "@/lib/constants";
import { safeNext } from "@/lib/safeNext";
import AuthForm from "@/components/AuthForm";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }) {
  const next = safeNext((await searchParams).next);
  const query = next ? `?next=${encodeURIComponent(next)}` : "";
  const user = await getSession();
  if (user) redirect(next || ROLE_HOME[user.role] || "/");

  return (
    <main className="container py-5" style={{ maxWidth: 420 }}>
      <h1 className="h4 mb-3">Daftar</h1>
      <AuthForm mode="register" next={next} />
      <p className="mt-3 mb-0">Sudah punya akun? <Link href={`/login${query}`}>Masuk</Link></p>
    </main>
  );
}
