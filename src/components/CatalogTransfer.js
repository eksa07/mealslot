"use client";

import { useRef, useState } from "react";

const money = value => "Rp" + value.toLocaleString("id-ID");
const count = (plan, action) => plan.rows.filter(row => row.action === action).length;
const summary = plan => count(plan,"Tambah") + " baru · " + count(plan,"Perbarui") + " diperbarui · " +
  count(plan,"Lewati") + " dilewati · " + plan.additions.length + " kategori baru";

export default function CatalogTransfer() {
  const input = useRef(null);
  const [photos,setPhotos] = useState(true);
  const [file,setFile] = useState(null);
  const [mode,setMode] = useState("skip");
  const [plan,setPlan] = useState(null);
  const [partial,setPartial] = useState(null);
  const [busy,setBusy] = useState("");
  const [error,setError] = useState("");
  const [notice,setNotice] = useState("");
  function saveDownload(blob, label, message) {
    const href = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = href;
    a.download = "MealSlot-"+label+"-"+new Date().toISOString().replace(/[:.]/g,"-")+".json";
    document.body.append(a); a.click(); a.remove();
    setTimeout(()=>URL.revokeObjectURL(href),30000);
    setNotice(message);
    setPartial(null);
  }
  function reset() { setPartial(null); setNotice(""); setError(""); setPlan(null); }

  async function run(action) {
    if (busy) return;
    const download = action === "export";
    const apply = action === "apply";
    setBusy(download ? "Menyiapkan unduhan…" : apply ? "Menyalin menu dan foto…" : "Memeriksa berkas…");
    setError(""); setNotice(""); setPartial(null);
    try {
      if (!download && (!file || file.size > 16*1024*1024)) throw Error("Pilih katalog MealSlot maksimal 16 MB.");
      const response = download
        ? await fetch("/api/catalog?photos="+Number(photos),{cache:"no-store"})
        : await fetch("/api/catalog?mode="+mode,{method:"POST",body:file,
          headers:{"Content-Type":"application/json",...(apply ? {"X-Catalog-Revision":plan.revision} : {})}});
      if (!response.ok) {
        const data = await response.json().catch(()=>null);
        throw Error(data?.message || "Permintaan gagal. Periksa katalog dan koneksi.");
      }
      if (download) {
        const blob = await response.blob();
        const exported = JSON.parse(await blob.text());
        const total = exported.menus.filter(item => item.photo).length;
        if (exported.missingPhotos?.length) {
          setPartial({blob, total, names:exported.missingPhotos});
        } else {
          saveDownload(blob,photos?"katalog":"tanpa-foto",
            "Unduhan dimulai. "+exported.menus.length+" menu dan "+total+" foto. Simpan JSON di tempat pribadi.");
        }
      } else {
        const data = await response.json();
        if (!apply) setPlan(data);
        else {
          setPlan(null); setFile(null); input.current.value = "";
          setNotice("Impor selesai. "+summary(data)+".");
        }
      }
    } catch (e) {
      if (!download) setPlan(null);
      setError(e instanceof TypeError ? "Koneksi terputus. Cek Kelola Menu sebelum mengulang." : e.message);
    } finally { setBusy(""); }
  }
  return (
    <>
      <fieldset disabled={!!busy} className="row g-3">
        <div className="col-md-5">
          <section className="border rounded-4 p-4 h-100">
            <h2 className="h5">1. Ekspor dari sumber</h2>
            <p className="small text-body-secondary">Unduh semua kategori, termasuk yang kosong, serta menu tersedia dan habis.</p>
            <label className="form-check mb-3">
              <input className="form-check-input" type="checkbox" checked={photos} onChange={e=>{setPartial(null);setNotice("");setPhotos(e.target.checked);}}/>
              Sertakan foto menu
            </label>
            <button type="button" className="btn btn-outline-primary" onClick={()=>run("export")}>Unduh katalog</button>
          </section>
        </div>
        <div className="col-md-7">
          <section className="border rounded-4 p-4 h-100">
            <h2 className="h5">2. Impor di tujuan</h2>
            <label className="form-label small" htmlFor="catalog">File JSON MealSlot · Maks. 16 MB, 300 menu, 150 kategori</label>
            <input id="catalog" ref={input} className="form-control mb-3" type="file" accept=".json,application/json"
              onChange={e=>{reset();setFile(e.target.files[0] || null);}}/>
            <label htmlFor="mode" className="form-label">Jika nama menu sama</label>
            <select className="form-select mb-3" id="mode" value={mode} onChange={e=>{reset();setMode(e.target.value);}}>
              <option value="skip">Lewati — pertahankan menu tujuan</option>
              <option value="update">Perbarui — gunakan isi file</option>
            </select>
            <button type="button" className="btn btn-primary" disabled={!file} onClick={()=>run("preview")}>Pratinjau</button>
          </section>
        </div>
      </fieldset>
      <div role="status" aria-live="polite" className="mt-3">
        {partial && <section className="alert alert-warning">
          <strong>{partial.total} foto siap. {partial.names.length} foto belum bisa disalin.</strong>
          <p className="mb-2 text-break">{partial.names.join(", ")}</p>
          <p>Untuk katalog lengkap, cek koneksi dan coba unduh lagi. Jika tetap gagal, unggah ulang foto di Kelola Menu. Semua menu tetap disertakan jika kamu lanjut sekarang.</p>
          <button type="button" className="btn btn-outline-dark" onClick={()=>
            saveDownload(partial.blob,"foto-tidak-lengkap","Unduhan dimulai dengan "+partial.total+" foto. Foto yang belum tersalin: "+partial.names.join(", ")+".")}>
            Unduh dengan {partial.total} foto yang tersedia
          </button>
        </section>}
        {busy && <p className="text-primary">{busy} Biarkan halaman ini terbuka.</p>}
        {notice && <div className="alert alert-success">{notice} <a href="/pemilik/menu">Lihat menu</a></div>}
        {error && <div role="alert" className="alert alert-danger">{error}</div>}
      </div>
      {plan && <section className="border rounded-4 p-3 p-md-4">
        <h2 className="h5">3. Tinjau perubahan</h2>
        <p className="fw-semibold">{summary(plan)}</p>
        {plan.additions.length > 0 && <p>Kategori baru: {plan.additions.join(", ")}</p>}
        {count(plan,"Perbarui") > 0 && <p className="alert alert-warning">Nama, deskripsi, harga, kategori dan status menu yang cocok akan mengikuti file. Foto lama diganti hanya jika ada foto baru. Unduh cadangan tujuan sebelum melanjutkan.</p>}
        <div className="table-responsive" style={{maxHeight:400}}>
          <table className="table align-middle small">
            <thead className="table-light sticky-top"><tr><th>Menu di file</th><th>Harga tujuan</th><th>Harga file</th><th>Foto</th><th>Tindakan</th></tr></thead>
            <tbody>{plan.rows.map(row=><tr key={row.name}>
              <td><strong>{row.name}</strong><div className="text-body-secondary">{row.category || "Tanpa kategori"} · {row.available?"Tersedia":"Habis"}</div></td>
              <td>{row.before === null ? "—":money(row.before)}</td><td>{money(row.price)}</td>
              <td>{row.photo}</td><td className={row.action==="Lewati"?"text-secondary":"text-primary fw-semibold"}>{row.action}</td>
            </tr>)}</tbody>
          </table>
        </div>
        <p className="small text-body-secondary mt-3">Menu lain tetap ada. Foto yang disalin akan menggunakan ruang penyimpanan tujuan.</p>
        {plan.additions.length + count(plan,"Tambah") + count(plan,"Perbarui") > 0
          ? <button className="btn btn-primary" disabled={!!busy} onClick={()=>run("apply")}>Konfirmasi impor</button>
          : <p className="mb-0">Tidak ada perubahan untuk disimpan.</p>}
      </section>}
    </>
  );
}
