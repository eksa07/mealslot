// Hari dan jam selalu WIB. UTC hanya dipakai untuk aritmetika kalender.
import { formatDate } from "./format";

export const weekdays = ["Minggu","Senin","Selasa","Rabu","Kamis","Jumat","Sabtu"];
export const defaults = { days:[1,2,3,4,5,6], start:"10:00", close:"20:00" };
export const weekday = date => new Date(date+"T00:00:00Z").getUTCDay();
export const windowDays = 14;
export function plusDays(date, count) {
  return new Date(Date.parse(date+"T00:00:00Z")+count*86400000).toISOString().slice(0,10);
}
export const validClock = t=>typeof t==="string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
const minutes = s => Number(s.slice(0,2))*60+Number(s.slice(3,5));
export function problem(rule) {
  if (!Array.isArray(rule?.days) || !rule.days.length || rule.days.length>7 ||
      rule.days.some(d=>!Number.isInteger(d) || d<0 || d>6) || new Set(rule.days).size!==rule.days.length)
    return "Pilih minimal satu hari buka.";
  if (![rule.start,rule.close].every(t=>typeof t==="string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(t)))
    return "Lengkapi jam buka dan jam tutup.";
  if (rule.start>=rule.close) return "Jam tutup harus setelah jam buka pada hari yang sama.";
  const rest = rule.rest;
  if (rest != null) {
    if (!validClock(rest.start) || !validClock(rest.end)) return "Lengkapi kedua jam istirahat.";
    if (rest.start >= rest.end) return "Akhir istirahat harus setelah jam mulai.";
    if (rest.start < rule.start || rest.end > rule.close)
      return "Jam istirahat harus berada di dalam jam buka.";
    if (rest.start === rule.start && rest.end === rule.close)
      return "Sisakan waktu untuk layanan atau gunakan fitur hari libur.";
  }
  return "";
}
export function choices(rule) {
  if (problem(rule)) return [];
  const out = [];
  for (let t=minutes(rule.start); t<minutes(rule.close); t+=15)
    out.push(String(Math.floor(t/60)).padStart(2,"0")+":"+String(t%60).padStart(2,"0"));
  return out;
}
function activeDay(state,date) {
  return !!state && state.rule.days.includes(weekday(date)) && !state.holidays.includes(date);
}
// Rentang setengah terbuka. Dua rentang yang hanya bersentuhan diperbolehkan.
export function duringService(state,date,time,duration=0) {
  if (!activeDay(state,date)) return false;
  const {start,close,rest}=state.rule;
  const at=minutes(time), end=at+Number(duration);
  if (at<minutes(start) || at>=minutes(close) || end>minutes(close)) return false;
  return !rest || at>=minutes(rest.end) || (at<minutes(rest.start) && end<=minutes(rest.start));
}

export function activePause(state,now) {
  const pause=state?.pause;
  return pause && (!pause.until || pause.until>now.datetime) ? pause : null;
}

export function checkoutStatus(state,now) {
  if (!state) return {open:false,kind:"unset",message:"Jadwal pemesanan belum tersedia."};
  const pause=activePause(state,now);
  const {start,close,rest}=state.rule;
  const dayOpen=activeDay(state,now.date);
  const time=now.datetime.slice(11,16);
  const inside=dayOpen && time>=start && time<close;
  const onBreak=inside && rest && time>=rest.start && time<rest.end;
  if (inside && !onBreak && !pause) {
    const limit=rest && time<rest.start ? rest.start : close;
    return {open:true,kind:"open",message:"Checkout buka sampai "+limit+" WIB."};
  }
  const kind=!inside ? "closed" : pause ? "paused" : "rest";
  const prefix = kind==="closed" ? "Restoran tutup." :
    kind==="rest" ? "Restoran sedang beristirahat." :
    "Pemesanan dijeda."+(pause.reason ? " "+pause.reason : "");
  if (pause && !pause.until)
    return {open:false,kind,message:prefix+" Checkout menunggu pemilik membuka kembali pemesanan."};

  // Cari waktu terdekat yang memenuhi semua syarat, termasuk saat jeda
  // bertumpuk dengan istirahat, jam tutup, atau hari libur.
  const earliest=pause?.until ?? now.datetime;
  const ranges=rest ? [[start,rest.start],[rest.end,close]] : [[start,close]];
  for (let i=0;i<=windowDays+7;i++) {
    const date=plusDays(now.date,i);
    if (!activeDay(state,date)) continue;
    for (const [a,b] of ranges) {
      if (a>=b || earliest>=date+" "+b+":00") continue;
      const next=earliest>date+" "+a+":00" ? earliest : date+" "+a+":00";
      const day=i===0 ? "hari ini" : i===1 ? "besok" : formatDate(date);
      const hour=next.slice(11,next.endsWith(":00") ? 16 : 19);
      return {open:false,kind,message:prefix+" Checkout dibuka "+day+" pukul "+hour+" WIB.",next};
    }
  }
  return {open:false,kind,message:prefix};
}
