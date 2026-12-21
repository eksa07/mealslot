import { query } from "@/lib/db";

export const dynamic = "force-dynamic"; // selalu ambil data terbaru dari database

export default async function Home() {
  const restoName = process.env.RESTO_NAME || "MealSlot";
  const color = process.env.RESTO_COLOR || "#0d6efd";

  let menus = [];
  let error = null;
  try {
    menus = await query("SELECT id, name, price, is_available FROM menus ORDER BY id");
  } catch (e) {
    error = e.message;
  }

  return (
    <main className="container py-4">
      <h1 style={{ color }}>{restoName}</h1>
      <p className="text-muted">Halaman uji Hari 1: koneksi aplikasi ke database.</p>

      {error ? (
        <div className="alert alert-danger">
          <strong>Database belum terhubung.</strong> {error}
        </div>
      ) : (
        <>
          <div className="alert alert-success">Database terhubung. {menus.length} menu ditemukan.</div>
          <div className="table-responsive">
            <table className="table table-bordered">
              <thead>
                <tr><th>ID</th><th>Menu</th><th>Harga</th><th>Tersedia</th></tr>
              </thead>
              <tbody>
                {menus.map((m) => (
                  <tr key={m.id}>
                    <td>{m.id}</td>
                    <td>{m.name}</td>
                    <td>Rp {Number(m.price).toLocaleString("id-ID")}</td>
                    <td>{m.is_available ? "Ya" : "Tidak"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </main>
  );
}
