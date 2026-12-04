/** Ilustrações originais (SVG) usadas na entrada e nos cabeçalhos. Decorativas: aria-hidden. */

export function DndArt({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 600 340" className={className} aria-hidden="true" preserveAspectRatio="xMidYMid slice">
      <defs>
        <radialGradient id="lantern" cx="78%" cy="38%" r="45%">
          <stop offset="0%" stopColor="#ffd9a0" stopOpacity="0.95" />
          <stop offset="35%" stopColor="#d08c4f" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#13271d" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="parch" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f6f0e1" />
          <stop offset="1" stopColor="#e3d5b2" />
        </linearGradient>
        <pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
          <line x1="0" y1="0" x2="0" y2="6" stroke="#2c5240" strokeWidth="1" opacity="0.35" />
        </pattern>
      </defs>
      <rect width="600" height="340" fill="#13271d" />
      {/* mapa de exploração */}
      <g transform="rotate(-4 300 170)">
        <path d="M40 40 L560 28 L570 300 L52 318 Z" fill="url(#parch)" />
        <path d="M80 250 C120 200 150 230 190 190 S260 120 300 150 S380 210 420 170 S500 90 540 120 L545 290 L70 300 Z" fill="#2c5240" opacity="0.85" />
        <path d="M80 250 C120 200 150 230 190 190 S260 120 300 150 S380 210 420 170 S500 90 540 120" fill="none" stroke="#1f3b2d" strokeWidth="2" />
        <path d="M110 80 q30 -20 60 0 t60 0" fill="none" stroke="#96592a" strokeWidth="1.5" />
        <path d="M120 100 q30 -18 60 0 t60 0" fill="none" stroke="#96592a" strokeWidth="1.2" opacity="0.7" />
        {/* montanhas */}
        {[0, 1, 2, 3].map((i) => (
          <path key={i} d={`M${330 + i * 34} 110 l18 -34 l18 34 z`} fill="url(#hatch)" stroke="#1f3b2d" strokeWidth="1.5" />
        ))}
        {/* trilha pontilhada */}
        <path d="M95 140 C150 160 190 120 240 135 S320 200 360 190 S430 230 470 215" fill="none" stroke="#96592a" strokeWidth="2.5" strokeDasharray="2 7" strokeLinecap="round" />
        <path d="M462 207 l14 14 M476 207 l-14 14" stroke="#8f1d1d" strokeWidth="3" strokeLinecap="round" />
        {/* rosa dos ventos */}
        <g transform="translate(130 255)">
          <circle r="26" fill="none" stroke="#96592a" strokeWidth="1.5" />
          <path d="M0 -32 L6 0 L0 32 L-6 0 Z" fill="#1f3b2d" />
          <path d="M-32 0 L0 6 L32 0 L0 -6 Z" fill="#b87333" />
          <text x="0" y="-36" textAnchor="middle" fontSize="11" fill="#1f3b2d" fontFamily="Georgia">N</text>
        </g>
      </g>
      {/* luz de lanterna */}
      <rect width="600" height="340" fill="url(#lantern)" />
      <g transform="translate(468 70)">
        <path d="M-6 -24 h12 M0 -30 v6" stroke="#96592a" strokeWidth="3" />
        <rect x="-16" y="-24" width="32" height="10" rx="2" fill="#96592a" />
        <path d="M-14 -14 L-18 40 H18 L14 -14 Z" fill="#ffe3b0" opacity="0.9" stroke="#96592a" strokeWidth="3" />
        <path d="M0 4 c-6 10 -4 20 0 24 c4 -4 6 -14 0 -24" fill="#d08c4f" />
        <rect x="-20" y="38" width="40" height="8" rx="2" fill="#96592a" />
      </g>
    </svg>
  );
}

export function OpArt({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 600 340" className={className} aria-hidden="true" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id="photo" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8a8780" />
          <stop offset="1" stopColor="#3b3a37" />
        </linearGradient>
        <filter id="grain">
          <feTurbulence baseFrequency="0.9" numOctaves="2" result="n" />
          <feColorMatrix type="saturate" values="0" />
          <feComponentTransfer><feFuncA type="linear" slope="0.08" /></feComponentTransfer>
          <feComposite in2="SourceGraphic" operator="in" />
        </filter>
      </defs>
      <rect width="600" height="340" fill="#1c1c1c" />
      {/* pasta do dossiê */}
      <path d="M30 50 h170 l20 -18 h350 v290 H30 z" fill="#2b2b2b" />
      <rect x="44" y="58" width="520" height="262" fill="#dedbd2" />
      <rect x="44" y="58" width="520" height="262" filter="url(#grain)" fill="#dedbd2" />
      {/* linhas de texto a grafite */}
      {Array.from({ length: 9 }).map((_, i) => (
        <path key={i} d={`M300 ${150 + i * 16} h${150 + ((i * 37) % 90)}`} stroke="#4a4a4a" strokeWidth="2" opacity="0.55" />
      ))}
      {/* fotografias */}
      <g transform="rotate(-6 140 140)">
        <rect x="70" y="80" width="130" height="100" fill="#f4f3ef" />
        <rect x="78" y="88" width="114" height="78" fill="url(#photo)" />
        <circle cx="135" cy="118" r="14" fill="#1c1c1c" opacity="0.8" />
        <path d="M108 166 q27 -34 54 0" fill="#1c1c1c" opacity="0.8" />
      </g>
      <g transform="rotate(5 260 210)">
        <rect x="190" y="180" width="120" height="96" fill="#f4f3ef" />
        <rect x="198" y="188" width="104" height="72" fill="url(#photo)" />
        <path d="M205 255 l25 -40 l20 25 l15 -15 l30 30 z" fill="#1c1c1c" opacity="0.75" />
      </g>
      <g transform="rotate(-3 470 110)">
        <rect x="420" y="70" width="110" height="86" fill="#f4f3ef" />
        <rect x="428" y="78" width="94" height="62" fill="url(#photo)" />
        <path d="M440 132 c10 -30 30 -40 45 -20 c8 -18 22 -12 30 8" stroke="#1c1c1c" strokeWidth="3" fill="none" opacity="0.8" />
      </g>
      {/* fio vermelho e alfinetes */}
      <path d="M135 92 L250 190 L475 80 L520 250" fill="none" stroke="#8f1d1d" strokeWidth="2.5" />
      {[[135, 92], [250, 190], [475, 80], [520, 250]].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="6" fill="#7a1212" stroke="#f4f3ef" strokeWidth="1.5" />
      ))}
      {/* carimbo */}
      <g transform="rotate(-12 420 280)">
        <rect x="350" y="258" width="150" height="38" fill="none" stroke="#7a1212" strokeWidth="3" />
        <text x="425" y="284" textAnchor="middle" fontSize="18" fontWeight="bold" fill="#7a1212" fontFamily="Courier New, monospace" letterSpacing="3">CONFIDENCIAL</text>
      </g>
      {/* sigilo riscado a grafite */}
      <g transform="translate(110 260)" stroke="#2b2b2b" strokeWidth="2" fill="none" opacity="0.7">
        <circle r="26" />
        <path d="M0 -26 L22 13 L-22 13 Z" />
        <circle r="6" />
      </g>
    </svg>
  );
}
