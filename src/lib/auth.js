import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { query } from "@/lib/db";
import { ROLE_HOME } from "@/lib/constants";

const COOKIE_NAME = "mealslot_session";
const MAX_AGE = 60 * 60 * 24 * 7; // 7 hari

function getSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error("JWT_SECRET belum diisi di .env.local");
  return secret;
}

export function hashPassword(plain) {
  return bcrypt.hash(plain, 10);
}

export function verifyPassword(plain, hash) {
  return bcrypt.compare(plain, hash);
}

// Simpan token login di cookie httpOnly (tidak bisa dibaca JavaScript di browser).
export async function setSessionCookie(user) {
  const token = jwt.sign({ id: user.id }, getSecret(), { expiresIn: MAX_AGE });
  const store = await cookies();
  store.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.COOKIE_SECURE === "true", // isi true di .env hanya jika situs memakai HTTPS
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function clearSessionCookie() {
  const store = await cookies();
  store.delete(COOKIE_NAME);
}

// Mengembalikan pengguna yang sedang login, atau null.
// Peran dan status aktif selalu dibaca ulang dari database.
export async function getSession() {
  const store = await cookies();
  const token = store.get(COOKIE_NAME)?.value;
  if (!token) return null;

  let payload;
  try {
    payload = jwt.verify(token, getSecret());
  } catch {
    return null;
  }

  const rows = await query(
    "SELECT id, name, email, role FROM users WHERE id = ? AND is_active = 1",
    [payload.id]
  );
  return rows[0] || null;
}

// Penjaga HALAMAN: belum login -> /login, peran salah -> halaman utama perannya.
// nextPath (opsional): halaman yang dibuka kembali setelah login.
export async function requirePageRole(roles, nextPath) {
  const user = await getSession();
  if (!user) redirect(nextPath ? `/login?next=${encodeURIComponent(nextPath)}` : "/login");
  if (!roles.includes(user.role)) redirect(ROLE_HOME[user.role] || "/");
  return user;
}

// Penjaga API. Pemakaian:
//   const { user, error } = await requireApiRole(["pemilik"]);
//   if (error) return error;
export async function requireApiRole(roles) {
  const user = await getSession();
  if (!user) {
    return { error: Response.json({ message: "Silakan login terlebih dahulu." }, { status: 401 }) };
  }
  if (roles && !roles.includes(user.role)) {
    return { error: Response.json({ message: "Anda tidak punya akses." }, { status: 403 }) };
  }
  return { user };
}
