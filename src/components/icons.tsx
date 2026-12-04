/** Ícones SVG próprios. Sempre acompanhados de texto para identificar sistema/estado. */
type P = { className?: string; title?: string };
const svg = (p: P, children: React.ReactNode, vb = "0 0 24 24") => (
  <svg viewBox={vb} className={p.className ?? "h-5 w-5"} aria-hidden={p.title ? undefined : true} role={p.title ? "img" : undefined} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
    {p.title && <title>{p.title}</title>}
    {children}
  </svg>
);
export const IconD20 = (p: P) => svg(p, <><path d="M12 2 21 7v10l-9 5-9-5V7z" /><path d="M12 2 7 12l5 10 5-10z" /><path d="M3 7l4 5H3m18-5-4 5h4M7 12h10" /></>);
export const IconEye = (p: P) => svg(p, <><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /><path d="M12 2v2M12 20v2" /></>);
export const IconCheck = (p: P) => svg(p, <path d="m5 12 5 5 9-10" />);
export const IconAlert = (p: P) => svg(p, <><path d="M12 3 2 20h20z" /><path d="M12 10v4M12 17h.01" /></>);
export const IconInfo = (p: P) => svg(p, <><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8h.01" /></>);
export const IconBook = (p: P) => svg(p, <><path d="M4 4h6a3 3 0 0 1 3 3v13a2 2 0 0 0-2-2H4z" /><path d="M20 4h-6a3 3 0 0 0-3 3" /><path d="M20 4v14h-7" /></>);
export const IconSpark = (p: P) => svg(p, <><path d="M12 3v4M12 17v4M3 12h4M17 12h4" /><path d="m6 6 2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6" /></>);
export const IconFile = (p: P) => svg(p, <><path d="M6 2h8l4 4v16H6z" /><path d="M14 2v4h4M9 13h6M9 17h6" /></>);
export const IconHeart = (p: P) => svg(p, <path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z" />);
export const IconShield = (p: P) => svg(p, <path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z" />);
export const IconLock = (p: P) => svg(p, <><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>);
