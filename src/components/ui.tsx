"use client";
import { useEffect, useId, useRef } from "react";
import { IconD20, IconEye } from "./icons";

export function SystemBadge({ system, className = "" }: { system: string; className?: string }) {
  return system === "op" ? (
    <span className={`badge bg-sangue-700 text-white ${className}`}><IconEye className="h-3.5 w-3.5" /> Ordem Paranormal</span>
  ) : (
    <span className={`badge border border-cobre-400 text-cobre-400 ${className}`}><IconD20 className="h-3.5 w-3.5" /> D&amp;D</span>
  );
}

export function Field({ label, hint, children, id }: { label: string; hint?: React.ReactNode; children: (id: string) => React.ReactNode; id?: string }) {
  const auto = useId();
  const fid = id ?? auto;
  return (
    <div>
      <label htmlFor={fid} className="label">{label}</label>
      {children(fid)}
      {hint && <p className="hint">{hint}</p>}
    </div>
  );
}

export function Dialog({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} onClose={onClose} aria-label={title} className={`m-auto w-[calc(100%-1.5rem)] ${wide ? "max-w-3xl" : "max-w-lg"} rounded-xl p-0 shadow-xl backdrop:bg-black/50`}>
      <div className="flex items-center justify-between border-b border-stone-200 px-4 py-3">
        <h2 className="h2 text-lg">{title}</h2>
        <button type="button" className="btn-ghost btn-sm" onClick={onClose} aria-label="Fechar">✕</button>
      </div>
      <div className="max-h-[75vh] overflow-y-auto p-4">{open && children}</div>
    </dialog>
  );
}

export function Notice({ kind = "info", children }: { kind?: "info" | "warn" | "error" | "ok"; children: React.ReactNode }) {
  const cls = { info: "border-sky-300 bg-sky-50 text-sky-900", warn: "border-amber-300 bg-amber-50 text-amber-900", error: "border-red-300 bg-red-50 text-red-900", ok: "border-emerald-300 bg-emerald-50 text-emerald-900" }[kind];
  const label = { info: "Informação", warn: "Atenção", error: "Erro", ok: "Concluído" }[kind];
  return (
    <div role={kind === "error" ? "alert" : "status"} className={`rounded-lg border px-3 py-2 text-sm ${cls}`}>
      <span className="sr-only">{label}: </span>
      {children}
    </div>
  );
}
