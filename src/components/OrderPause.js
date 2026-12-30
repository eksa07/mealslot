"use client";

import {useEffect, useState, useTransition} from "react";
import {useRouter} from "next/navigation";
import Link from "next/link";
import {activePause, checkoutStatus} from "@/lib/serviceHours";
import {formatDate} from "@/lib/format";
import s from "./OrderPause.module.css";

const labels={open:"Buka",closed:"Tutup",rest:"Istirahat",paused:"Pemesanan dijeda",unset:"Jadwal belum diatur"};
const preset = [[15,"15 menit"],[30,"30 menit"],[60,"1 jam"],["custom","Sampai pukul…"],["manual","Sampai dibuka manual"]];
const ms = str => Date.parse(str.replace(" ","T")+"Z");

function Countdown({now,until}) {
  const router = useRouter();
  const [left,setLeft]=useState(Math.max(0,Math.ceil((ms(until)-ms(now))/1000)));
  useEffect(()=>{
    const end=Date.now()+ms(until)-ms(now);
    const timer=setInterval(()=>{
      const n=Math.max(0,Math.ceil((end-Date.now())/1000));
      setLeft(n);
      if (!n) {clearInterval(timer); router.refresh();}
    },1000);
    return ()=>clearInterval(timer);
  },[now,until,router]);
  return <b className={s.remaining}>Sisa {Math.floor(left/60)} menit {String(left%60).padStart(2,"0")} detik</b>;
}

export default function OrderPause({state,now}) {
  const router=useRouter();
  const [pending,transition]=useTransition();
  const [saving,setSaving]=useState(false);
  const [edit,setEdit]=useState(false);
  const [reason,setReason]=useState("");
  const [until,setUntil]=useState("");
  const [duration,setDuration]=useState(30);
  const [error,setError]=useState("");
  const busy=pending || saving;
  const pause=activePause(state,now);
  const status=checkoutStatus(state,now);

  async function apply(action) {
    if (busy) return;
    setSaving(true);setError("");
    try {
      const res=await fetch("/api/service-hours",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({action,revision:state.revision,today:now.date,duration,reason,until})});
      const result=await res.json();
      if(!res.ok) throw Error(result.message||"Perubahan gagal disimpan.");
      setEdit(false);setReason("");setUntil("");setDuration(30);
      transition(()=>router.refresh());
    } catch(err) { setError(err.message || "Periksa koneksi dan coba lagi."); }
    finally {setSaving(false);}
  }

  return <section className={s.box} aria-label="Status pemesanan">
    <div className={s.line}>
      <div>
        <div className={s.row}>
          <strong className={status.open?s.green:pause || status.kind==="rest"?s.amber:s.grey}>
            {pause?"Pemesanan dijeda":labels[status.kind]}
          </strong>
          {pause?.until && <Countdown now={now.datetime} until={pause.until}/>}
        </div>
        <div className={s.text} role="status">{status.message}</div>
        {pause?.until && <small>Jeda berakhir {pause.until.slice(0,10)!==now.date ? formatDate(pause.until.slice(0,10))+" " : ""}
          pukul {pause.until.slice(11)} WIB. Jam operasional tetap berlaku.</small>}
        {pause && <small>Pesanan yang sudah masuk tetap perlu dilayani.</small>}
      </div>
      {pause ? <button disabled={busy} onClick={()=>apply("resume")} className={s.primary}>Akhiri jeda</button> :
        status.open ? <button disabled={busy} aria-expanded={edit} onClick={()=>{setEdit(!edit);setError("");}}>
          {edit?"Batal":"Jeda pemesanan"}</button> :
        <Link href="/pemilik/slot">Jadwal layanan →</Link>}
    </div>
    {edit && !pause && status.open && <form onSubmit={e=>{e.preventDefault();apply("pause");}}>
      <fieldset disabled={busy}>
        <legend>Berapa lama pemesanan dijeda?</legend>
        <div className={s.row}>{preset.map(([key,label])=><button type="button" key={key} aria-pressed={key===duration}
          onClick={()=>{setDuration(key);setError("");}}>{label}</button>)}</div>
        {duration==="custom" && <label>Sampai pukul (hari ini, WIB)
          <input type="time" required value={until} onChange={e=>setUntil(e.target.value)}/></label>}
        <label>Pesan untuk pelanggan (opsional)
          <input type="text" maxLength={120} value={reason} onChange={e=>setReason(e.target.value)}
            placeholder="Misalnya, dapur sedang menyiapkan banyak pesanan."/></label>
        <div className={s.line}>
          <small>Checkout berhenti untuk semua pesanan baru. Pesanan lama tetap berjalan.
          {duration==="manual" && " Jeda ini tetap aktif besok sampai kamu mengakhirinya."}</small>
          <button type="submit" className={s.primary}>{busy?"Menyimpan…":"Mulai jeda"}</button>
        </div>
      </fieldset>
    </form>}
    {error && <p role="alert" className="text-danger mt-2 mb-0">{error}</p>}
  </section>;
}
