import { query } from "@/lib/db";
import { hashPassword, setSessionCookie } from "@/lib/auth";
import { ROLES, ROLE_HOME } from "@/lib/constants";
import { logActivity } from "@/lib/services/activity";

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ message: "Data tidak valid." }, { status: 400 });
  }

  const name = String(body.name || "").trim();
  const email = String(body.email || "").trim().toLowerCase();
  const password = String(body.password || "");

  if (name.length < 2 || name.length > 100) {
    return Response.json({ message: "Nama harus 2 sampai 100 karakter." }, { status: 400 });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 150) {
    return Response.json({ message: "Format email tidak valid." }, { status: 400 });
  }
  if (password.length < 6 || password.length > 72) {
    return Response.json({ message: "Password harus 6 sampai 72 karakter." }, { status: 400 });
  }

  try {
    const passwordHash = await hashPassword(password);
    // Role selalu pelanggan: pendaftaran publik tidak boleh membuat pemilik atau kurir.
    const result = await query(
      "INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)",
      [name, email, passwordHash, ROLES.PELANGGAN]
    );
    await setSessionCookie({ id: result.insertId });
    await logActivity(result.insertId, "register", `Pelanggan baru: ${email}`);
    return Response.json(
      { user: { id: result.insertId, name, role: ROLES.PELANGGAN }, redirect: ROLE_HOME[ROLES.PELANGGAN] },
      { status: 201 }
    );
  } catch (e) {
    if (e.code === "ER_DUP_ENTRY") {
      return Response.json({ message: "Email sudah terdaftar." }, { status: 409 });
    }
    console.error(e);
    return Response.json({ message: "Terjadi kesalahan pada server." }, { status: 500 });
  }
}
