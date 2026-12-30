"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { defaults, duringService, plusDays, problem, weekday, weekdays, windowDays } from "@/lib/serviceHours";
import { formatDate } from "@/lib/format";
import s from "./ServiceHours.module.css";

const week = [1,2,3,4,5,6,0];
const daysLabel = days => days.length===7 ? "Setiap hari" :
  week.filter(d=>days.includes(d)).map(d=>weekdays[d].slice(0,3)).join(", ");

export default function ServiceHours(props) {
  const [date,setDate] = useState(props.today);
  return <ScheduleForm key={props.initial?.revision ?? 0} {...props} date={date} setDate={setDate}/>;
}

function ScheduleForm({ initial,today,rows,date,setDate }) {
  const router = useRouter();
  const [refreshing,transition] = useTransition();
  const [sending,setSending] = useState(false);
  const [error,setError] = useState("");
  const [editing,setEditing] = useState(!initial);
  const [rule,setRule] = useState(initial?.rule ?? defaults);
  const dates = Array.from({length:windowDays},(_,i)=>plusDays(today,i));

  const busy = refreshing || sending;
  const issue = problem(rule);

  const dayRows = rows.filter(row=>row.slot_date===date);
  const available = dayRows.filter(row=>row.is_open && initial && duringService(initial,date,row.slot_time));
  const orders = dayRows.reduce((n,row)=>n+Number(row.orders),0);
  const closed = initial?.holidays.includes(date);

  function patch(fields) { setRule({...rule,...fields}); setError(""); }
  function pick(d) {
    patch({days:rule.days.includes(d) ? rule.days.filter(v=>v!==d) : [...rule.days,d]});
  }

  async function submit(action) {
    if (busy) return;
    let prompt;
    if (action==="save") {
      if (issue) return;
      const old=initial?.rule;
      const sameHours=old && !initial.legacy && old.start===rule.start && old.close===rule.close &&
        old.days.length===rule.days.length && old.days.every(d=>rule.days.includes(d));
      prompt = sameHours ? "Simpan pengaturan jam istirahat? Pesanan yang sudah masuk tetap perlu dilayani. Jam manual dan tanggal libur dipertahankan." :
        "Terapkan jadwal mulai hari ini? Pilihan jam selama 14 hari ke depan akan mengikuti pola baru, termasuk jam yang diatur manual. Tanggal libur khusus tetap ditutup. Pesanan yang sudah masuk tetap berlaku.";
    } else if (action==="stop") {
      prompt = "Hapus pola mingguan dan tanggal libur? Checkout akan ditutup sampai jadwal baru disimpan. Pesanan lama tetap berlaku.";
    } else {
      prompt = (action==="close" ? "Tutup checkout dan layanan pada " : "Kembalikan pilihan jam sesuai jadwal mingguan pada ")+
        formatDate(date)+"? "+(orders ? orders+" pesanan aktif tetap perlu dilayani." : "Pesanan yang sudah masuk tetap berlaku.");
    }
    if (!window.confirm(prompt)) return;
    setError(""); setSending(true);
    try {
      const res = await fetch("/api/service-hours",{
        method:"POST", headers:{"Content-Type":"application/json"},
        body:JSON.stringify({action,date,today,revision:initial?.revision ?? 0,rule})
      });
      const result = await res.json();
      if (!res.ok) throw Error(result.message || "Jadwal gagal disimpan.");

      transition(()=>router.refresh());
    } catch(e) { setError(e.message || "Coba muat ulang jadwal."); }
    finally { setSending(false); }
  }
  return <div className={s.root}>
    <p className={s.intro}>Pelanggan hanya bisa checkout saat restoran buka. Saat tutup, mereka tetap bisa melihat menu dan mengisi keranjang.</p>
    {initial?.legacy && <p className="alert alert-warning">Jam terakhir dari jadwal lama dipakai sebagai jam tutup. Periksa lalu simpan ulang jam operasional.</p>}
    {error && <div role="alert" className="alert alert-danger">{error}</div>}
    <fieldset disabled={busy}>
      {editing ? <form className={s.grid} onSubmit={e=>{e.preventDefault();submit("save");}}>
        <section className={s.panel}>
          <h2>Hari buka</h2>
          <p>Ketuk nama hari untuk membuka atau menutup layanan.</p>
          <div className={s.week}>{week.map(d=><button type="button" key={d} aria-label={weekdays[d]}
            aria-pressed={rule.days.includes(d)} onClick={()=>pick(d)}>{weekdays[d].slice(0,3)}</button>)}</div>
          <div className={s.quick}>
            <button type="button" onClick={()=>patch({days:week})}>Setiap hari</button>
            <button type="button" onClick={()=>patch({days:week.slice(0,5)})}>Senin–Jumat</button>
          </div>
          <h2>Jam operasional (WIB)</h2>
          <div className={s.inputs}>
            <label>Jam buka<input required type="time" value={rule.start} onChange={e=>patch({start:e.target.value})}/></label>
            <label>Jam tutup<input required type="time" value={rule.close} onChange={e=>patch({close:e.target.value})}/></label>
          </div>
          <p>Selama jam buka, pelanggan juga bisa memesan untuk hari berikutnya.</p>
          <div className={s.rest}>
            <label><input type="checkbox" checked={!!rule.rest}
              onChange={e=>patch({rest:e.target.checked ? {start:"12:00",end:"13:00"} : null})}/>
              Istirahat rutin <small>(opsional)</small></label>
            {rule.rest && <>
              <div className={s.inputs}>
                <label>Mulai istirahat<input required type="time" value={rule.rest.start}
                  onChange={e=>patch({rest:{...rule.rest,start:e.target.value}})}/></label>
                <label>Selesai istirahat<input required type="time" value={rule.rest.end}
                  onChange={e=>patch({rest:{...rule.rest,end:e.target.value}})}/></label>
              </div>
              <p>Berlaku setiap hari buka. Checkout dijeda dan pelanggan tidak bisa memilih waktu yang beririsan dengan istirahat.</p>
            </>}
          </div>
        </section>
        <section className={s.preview}>
          <h2>Ringkasan jadwal</h2>
          <div aria-live="polite">
            {issue ? <p role="alert" className={s.warn}>{issue}</p> : <>
              <strong>{daysLabel(rule.days)}</strong>
              <p style={{fontSize:22,fontWeight:700,color:"var(--tone)"}}>{rule.start} – {rule.close} WIB</p>
              {rule.rest && <p><b>Istirahat {rule.rest.start} – {rule.rest.end} WIB</b></p>}
              <p>Mulai pukul {rule.close} WIB, checkout ditutup untuk semua layanan, termasuk pesanan untuk besok.</p>
            </>}
          </div>
          <div className={s.note}>
            <strong>Berulang setiap minggu</strong>
            <p>Jadwal tersedia untuk 14 hari ke depan dan diperpanjang otomatis.</p>
            {!!rows.length && <p>Perubahan hari atau jam buka menyesuaikan jam manual. Pesanan lama tetap berlaku.</p>}
          </div>
          <button type="submit" className={s.primary} disabled={!!issue}>{busy?"Menyimpan…":"Simpan jadwal"}</button>
          {initial && <button className={s.secondary} type="button" onClick={()=>{setEditing(false);patch(initial.rule);}}>Batal</button>}
        </section>
      </form> : <section className={s.panel}>
        <div className={s.flex}>
          <div><span className={s.badge}>Otomatis aktif</span>
            <h2>{daysLabel(initial.rule.days)}</h2>
            <strong>{initial.rule.start} – {initial.rule.close} WIB</strong>
            {initial.rule.rest && <p>Istirahat setiap hari buka pukul {initial.rule.rest.start} – {initial.rule.rest.end} WIB.</p>}
            <p>Jadwal berulang setiap minggu. Pilihan jam untuk 14 hari ke depan diperbarui otomatis.</p>
          </div>
          <button className={s.secondary} onClick={()=>setEditing(true)}>Ubah jadwal</button>
        </div>
      </section>}
      {!editing && <section className={s.panel}>
        <h2>{initial?"Atur hari libur":"Jadwal manual yang sudah ada"}</h2>
        <p>Pilih tanggal untuk menutup layanan sehari atau membukanya kembali.</p>
        <div className={s.calendar}>{dates.map(d=>{
          const has = initial && initial.rule.days.includes(weekday(d)) && !initial.holidays.includes(d);
          return <button key={d} aria-label={formatDate(d)} aria-pressed={d===date} onClick={()=>setDate(d)}>
            <span>{d===today?"Hari ini":weekdays[weekday(d)].slice(0,3)}</span>
            <strong>{Number(d.slice(-2))}</strong>
            <small>{has?"Buka":initial?.holidays.includes(d)?"Libur":"—"}</small>
          </button>;
        })}</div>
        <div className={s.flex}>
          <div><strong>{formatDate(date)} · WIB</strong>
            <p>{available.length ? "Layanan tersedia." : "Tidak ada jam tersisa untuk pesanan baru."}
              {orders>0 && " Ada "+orders+" pesanan aktif yang tetap perlu dilayani."}</p>
          </div>
          {initial && (!closed && initial.rule.days.includes(weekday(date)) ?
            <button className={s.secondary} onClick={()=>submit("close")}>Tutup tanggal ini</button> :
            closed && <button className={s.secondary} onClick={()=>submit("restore")}>Ikuti jadwal mingguan</button>)}
        </div>

        {initial && <p>Libur khusus hanya berlaku pada tanggal yang dipilih. Pesanan yang sudah masuk tidak dibatalkan.</p>}
      </section>}
      <details className={s.extra}>
        <summary>Pengaturan lanjutan</summary>
        <p>Untuk menambah satu jam khusus, menutup jam istirahat, atau melihat riwayat, buka pengaturan manual. Menyimpan ulang pola mingguan akan menyesuaikan jam manual dalam 14 hari ke depan.</p>
        <div className={s.flex}>
          <Link href="/pemilik/slot/manual">Buka pengaturan manual →</Link>
          {initial && <button className={s.secondary} onClick={()=>submit("stop")}>Nonaktifkan checkout</button>}
        </div>
      </details>
    </fieldset>
  </div>;
}
