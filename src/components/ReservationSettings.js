import { reservationFields, policyProblem } from "@/lib/reservationPolicy";
import s from "./SettingsForm.module.css";

export default function ReservationSettings({ policy, dineIn, onChange }) {
  const enabled = dineIn && policy.reservation_enabled;
  const problem = policyProblem(policy, dineIn);
  return (
    <section className={s.booking} aria-labelledby="booking-heading">
      <div className={s.bookingHead}>
        <div>
          <h2 id="booking-heading">Reservasi tempat duduk</h2>
          <small>Khusus makan di tempat. Take Away dan Delivery tidak memakai kuota kursi.</small>
        </div>
        <label className={s.option}>
          <strong>{enabled ? "Aktif" : "Nonaktif"}</strong>
          <input aria-label="Reservasi tempat duduk" role="switch" type="checkbox"
            disabled={!dineIn} checked={enabled}
            onChange={e => onChange({ ...policy, reservation_enabled: e.target.checked })} />
        </label>
      </div>
      {!dineIn ? <p className={s.info}>Aktifkan Makan di tempat untuk menggunakan reservasi. Nilai yang sudah tersimpan tetap ada.</p>
        : !enabled ? <p className={s.info}>Pelanggan dapat memesan makanan lebih dulu. Tempat duduk mengikuti ketersediaan saat tiba.</p>
        : <>
          <p className={s.info}>Saat pesanan dibuat, kursi ditahan sampai batas pembayaran atau jam kedatangan, mana yang lebih dulu.</p>
          <div className={s.inputs}>
            {reservationFields.map(({ key, label, hint, min, max, unit, example }) => (
              <div key={key}>
                <label htmlFor={key}>{label}</label>
                <div className={s.number}>
                  <input id={key} value={policy[key]} type="number" inputMode="numeric" required min={min} max={max}
                    step="1" placeholder={example ? "Contoh " + example : undefined} aria-describedby={key + "-help"}
                    onChange={e => onChange({ ...policy, [key]: e.target.value })}/>
                  <span>{unit}</span>
                </div>
                <small id={key + "-help"}>{hint}</small>
              </div>
            ))}
          </div>
          <div aria-live="polite" className={s.result}>
            {problem ? <span className="text-danger">{problem}</span> :
              <>Contoh jika seluruh kursi masih kosong, satu rombongan berisi <b>{Number(policy.max_guests)} orang</b> akan menyisakan <b>{Number(policy.seat_capacity) - Number(policy.max_guests)} kursi</b> selama {Number(policy.duration_minutes)} menit.</>}
          </div>
        </>}
    </section>
  );
}
