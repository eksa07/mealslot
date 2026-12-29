import { requireApiRole } from "@/lib/auth";

export const dynamic = "force-dynamic";

// Untuk pengujian: menampilkan pengguna yang sedang login.
export async function GET() {
  const { user, error } = await requireApiRole(null);
  if (error) return error;
  return Response.json({ user });
}
