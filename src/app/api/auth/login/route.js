import { query } from "@/lib/db";
import { verifyPassword, setSessionCookie } from "@/lib/auth";
import { ROLE_HOME } from "@/lib/constants";
import { logActivity } from "@/lib/services/activity";

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ message: "Data tidak valid." }, { status: 400 });
  }

  const email = String(body.email || "").trim().toLowerCase();
  const password = String(body.password || "");
  if (!email || !password) {
    return Response.json({ message: "Email dan password wajib diisi." }, { status: 400 });
  }

  try {
    const rows = await query(
      "SELECT id, name, role, password_hash, is_active FROM users WHERE email = ?",
      [email]
    );
    const user = rows[0];
    const valid = user && user.is_active && (await verifyPassword(password, user.password_hash));

    // Pesan sengaja sama untuk email salah maupun password salah.
    if (!valid) {
      return Response.json({ message: "Email atau password salah." }, { status: 401 });
    }

    await setSessionCookie(user);
    await logActivity(user.id, "login", `Login: ${email}`);
    return Response.json({
      user: { id: user.id, name: user.name, role: user.role },
      redirect: ROLE_HOME[user.role] || "/",
    });
  } catch (e) {
    console.error(e);
    return Response.json({ message: "Terjadi kesalahan pada server." }, { status: 500 });
  }
}
