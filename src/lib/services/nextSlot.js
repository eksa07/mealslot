import { ensureSchedule } from "./weeklySchedule";
import { nowJakarta } from "@/lib/time";
import { checkoutStatus, weekdays } from "@/lib/serviceHours";

export async function openingInfo() {
  const state = await ensureSchedule();
  const now = nowJakarta();
  const status = checkoutStatus(state,now);
  if (!state) return {...status,hours:"",refresh:60};
  const {days,start,close,rest} = state.rule;
  const label = days.length===7 ? "Setiap hari" :
    [1,2,3,4,5,6,0].filter(i=>days.includes(i)).map(i=>weekdays[i].slice(0,3)).join(", ");
  const edges=[start,close,rest?.start,rest?.end].filter(Boolean).map(t=>now.date+" "+t+":00");
  if (state.pause?.until) edges.push(state.pause.until);
  const next = edges.filter(at=>at>now.datetime).sort()[0];
  const ms = str=>Date.parse(str.replace(" ","T")+"Z");
  const refresh = next ? Math.min(60,Math.ceil((ms(next)-ms(now.datetime))/1000)+1) : 60;
  const hours = label+" · "+start+"–"+close+" WIB"+(rest?" · Istirahat "+rest.start+"–"+rest.end+" WIB":"");
  return {...status,hours,refresh};
}
