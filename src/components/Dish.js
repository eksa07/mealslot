// Ilustrasi dekoratif lokal, tanpa permintaan ke layanan gambar.
export default function Dish() {
  return (
    <svg viewBox="0 0 470 310" width="100%" height="100%" aria-hidden="true" fill="none">
      <circle cx="243" cy="166" r="142" fill="#ffe3a8"/>
      <g stroke="#ffe6ac" strokeWidth="4" strokeLinecap="round">
        <path d="M40 107h24m-12-12v24M421 221h18m-9-9v18M382 36h19m-9-9v18M85 254h23m-12-12v24"/>
        <path d="M85 55l13 14m-30 3 20 10m319 47 24-8m-16 20 20 2"/>
      </g>
      <ellipse cx="245" cy="274" rx="146" ry="14" fill="#172b23" opacity=".26"/>
      <g transform="rotate(-9 236 155)" stroke="#342922" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round">
        <path fill="#c75932" d="M78 145q12 118 159 118t158-118Z"/>
        <ellipse cx="237" cy="146" rx="159" ry="108" fill="#fff6dc"/>
        <ellipse cx="237" cy="146" rx="139" ry="91" fill="#f4c990" strokeWidth="2"/>
        <path fill="#85a94e" d="M132 141q-59-8-21-37-23-26 18-23-9-40 33-20 26-33 37 4 44-6 28 36l-33 60Z"/>
        <path d="m192 133-57-47m19 16-27 3m42 8-3-36" strokeWidth="3"/>
        <path fill="#fffefa" d="M184 170q-11-35 15-59 6-21 29-20 27-29 60 0 40-1 41 38 32 29-7 63-61 72-138-22Z"/>
        {[0,1,2].map((n) => <g key={n} transform={`translate(${302+n*15} ${87+n*32}) rotate(${n*26})`}>
          <ellipse rx="39" ry="26" fill="#7ba347"/>
          <ellipse rx="30" ry="19" fill="#e7efaf" stroke="none"/>
          <path d="m-12 0 5 3m9-11v4m9 7 5-3" stroke="#89ae53" strokeWidth="3"/>
        </g>)}
        <path fill="#e87735" d="M110 148q-10-24 15-29 0-26 29-22 30-16 40 5 32-5 39 25 28 19 3 46-7 38-47 33-28 21-52-10-35-5-27-48Z"/>
        <path fill="#b43b21" stroke="none" d="M115 152q35 39 89 6l23 12q-12 30-41 30-28 17-44-11-29 0-27-37"/>
        <path d="m136 125 10-5 10 8m-6 40 10-13 17 2m3-41 11-4m-55 33-11-4m53 41 12-7" stroke="#ffbd55" strokeWidth="6"/>
        <path fill="#fffcf1" d="M185 138q-19-28 15-44 6-37 52-29 37-18 57 19 44 10 20 50 5 29-30 35-18 27-59 11-52 12-55-42Z"/>
        <ellipse cx="259" cy="119" rx="43" ry="35" fill="#ffac12"/>
        <path d="M234 113q5-14 22-16" stroke="#fff2aa" strokeWidth="7"/>
        <path fill="#f75532" d="M209 205q47 15 91-18 25-14 26 7 1 15-28 22-58 16-89-11Z"/>
        <path d="m319 186 9 12q1-17 18-20" stroke="#43733c" strokeWidth="7"/>
        <path d="m118 219 13 17m7-5 12 15m-48-43 5 9" stroke="#ffbe78"/>
      </g>
    </svg>
  );
}
