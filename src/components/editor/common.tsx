"use client";
import { useId } from "react";
import type { SheetDoc, DocOf, SheetKind } from "@/rules/doc";
import { IconLock } from "../icons";

export type Upd = (fn: (d: SheetDoc) => void) => void;
export type StepProps<K extends SheetKind> = { doc: DocOf<K>; upd: Upd };

export function Sel({ label, value, onChange, options, hint, placeholder }: { label: string; value: string; onChange: (v: string) => void; options: { value: string; label: string }[]; hint?: string; placeholder?: string }) {
  const id = useId();
  return (
    <div>
      <label className="label" htmlFor={id}>{label}</label>
      <select id={id} className="input" value={value} onChange={(e) => onChange(e.target.value)}>
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      {hint && <p className="hint">{hint}</p>}
    </div>
  );
}

export function Num({ label, value, onChange, min, max, step, hint }: { label: string; value: number; onChange: (v: number) => void; min?: number; max?: number; step?: number; hint?: string }) {
  const id = useId();
  return (
    <div>
      <label className="label" htmlFor={id}>{label}</label>
      <input id={id} type="number" inputMode="numeric" className="input tabular-nums" value={Number.isFinite(value) ? value : ""} min={min} max={max} step={step}
        onChange={(e) => { const n = Number(e.target.value); if (e.target.value !== "" && Number.isFinite(n)) onChange(n); }} />
      {hint && <p className="hint">{hint}</p>}
    </div>
  );
}

export function Txt({ label, value, onChange, long, hint, placeholder }: { label: string; value: string; onChange: (v: string) => void; long?: boolean; hint?: string; placeholder?: string }) {
  const id = useId();
  return (
    <div>
      <label className="label" htmlFor={id}>{label}</label>
      {long ? <textarea id={id} className="input min-h-24" value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
        : <input id={id} className="input" value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />}
      {hint && <p className="hint">{hint}</p>}
    </div>
  );
}

export function Checks({ legend, options, value, onChange, max, hint }: { legend: string; options: { value: string; label: string; disabled?: boolean; note?: string }[]; value: string[]; onChange: (v: string[]) => void; max?: number; hint?: string }) {
  return (
    <fieldset>
      <legend className="label">{legend}{max !== undefined && <span className="ml-2 font-normal text-stone-600">({value.length} de {max})</span>}</legend>
      <div className="grid gap-x-4 gap-y-1 sm:grid-cols-2">
        {options.map((o) => {
          const on = value.includes(o.value);
          return (
            <label key={o.value} className={`flex min-h-9 items-center gap-2 text-sm ${o.disabled ? "text-stone-400" : ""}`}>
              <input type="checkbox" className="h-5 w-5" checked={on} disabled={o.disabled && !on}
                onChange={(e) => onChange(e.target.checked ? [...value, o.value] : value.filter((x) => x !== o.value))} />
              {o.label}{o.note && <span className="text-xs text-stone-500">{o.note}</span>}
            </label>
          );
        })}
      </div>
      {hint && <p className="hint">{hint}</p>}
    </fieldset>
  );
}

/** Marca um campo como confirmado pelo usuário: a IA não pode alterá-lo. */
export function Confirm({ doc, upd, path, label }: { doc: SheetDoc; upd: Upd; path: string; label: string }) {
  const on = doc.confirmed.includes(path);
  return (
    <label className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border px-2 text-xs ${on ? "border-cobre-500 bg-marfim-100 text-cobre-600" : "border-stone-300 text-stone-600"}`}>
      <input type="checkbox" className="h-4 w-4" checked={on} onChange={(e) => upd((d) => { d.confirmed = e.target.checked ? [...d.confirmed, path] : d.confirmed.filter((x) => x !== path); })} />
      <IconLock className="h-3.5 w-3.5" /> Confirmar {label}
    </label>
  );
}

export function Section({ title, children, aside }: { title: string; children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-base font-bold text-stone-900">{title}</h3>{aside}</div>
      {children}
    </section>
  );
}
