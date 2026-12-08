"use client";
import { useState } from "react";
import type { Computed, CalcField } from "@/rules/computed";
import type { SheetDoc } from "@/rules/doc";
import { Dialog, SystemBadge } from "../ui";
import { IconAlert, IconHeart, IconInfo, IconShield } from "../icons";
import type { Upd } from "./common";

const MAIN: Record<string, string[]> = {
  dnd_pc: ["hp", "ac", "init", "speed", "pb", "passive"],
  dnd_monster: ["cr", "hp", "ac", "attack", "dpr", "dc", "pb", "speed"],
  op_agent: ["pv", "pe", "san", "defesa", "peLimit", "ritualDT", "deslocamento", "pd"],
  op_threat: ["vd", "pv", "defesa", "attack", "damage", "dt", "presence", "deslocamento"],
};

/** Prévia ao vivo: mesmos dados e cálculos usados no PDF e no modo de sessão. */
export function Preview({ doc, c, upd, onGoStep }: { doc: SheetDoc; c: Computed; upd?: Upd; onGoStep?: (step: string) => void }) {
  const [open, setOpen] = useState<CalcField | null>(null);
  const op = doc.system === "op";
  const keys = MAIN[doc.kind].filter((k) => c.fields[k]);
  const extra = Object.keys(c.fields).filter((k) => !keys.includes(k) && !k.startsWith("skill.") && !k.startsWith("save.") && !k.startsWith("attr."));
  return (
    <div className={`space-y-4 rounded-xl border-2 p-4 ${op ? "border-sangue-700 bg-marfim-100" : "border-cobre-500 bg-marfim-100"}`} aria-label="Prévia da ficha">
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold text-stone-900" data-testid="preview-title">{c.title}</h2>
          <p className="text-sm text-stone-700">{c.subtitle || "Escolhas em andamento"}</p>
        </div>
        <SystemBadge system={doc.system} />
      </header>

      {(c.pending.length > 0 || c.issues.length > 0) && (
        <div className="space-y-2" aria-live="polite">
          {c.issues.filter((i) => i.level === "erro").map((i, n) => <p key={`e${n}`} className="flex gap-2 rounded-lg bg-red-100 px-2 py-1 text-sm text-red-900"><IconAlert className="mt-0.5 h-4 w-4 shrink-0" />{i.message}</p>)}
          {c.pending.length > 0 && (
            <div className="rounded-lg bg-amber-100 px-2 py-1 text-sm text-amber-950" data-testid="pending">
              <p className="font-semibold">Falta decidir ({c.pending.length}):</p>
              <ul className="space-y-0.5">{c.pending.map((p) => (
                <li key={p.key} className="flex flex-wrap items-center gap-2">• {p.message}{onGoStep && p.step && <button type="button" className="text-xs font-semibold underline" onClick={() => onGoStep(p.step!)}>Ir para a etapa</button>}</li>
              ))}</ul>
            </div>
          )}
          {c.issues.filter((i) => i.level === "aviso").map((i, n) => <p key={`a${n}`} className="flex gap-2 text-xs text-amber-900"><IconInfo className="mt-0.5 h-4 w-4 shrink-0" />{i.message}</p>)}
        </div>
      )}

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {keys.map((k) => <StatBox key={k} f={c.fields[k]} onExplain={() => setOpen(c.fields[k])} />)}
      </div>

      {c.abilities.length > 0 && (
        <div className={`grid gap-2 ${op ? "grid-cols-5" : "grid-cols-3 sm:grid-cols-6"}`}>
          {c.abilities.map((a) => (
            <button type="button" key={a.key} className="stat hover:border-cobre-500" onClick={() => c.fields[`attr.${a.key}`] && setOpen(c.fields[`attr.${a.key}`])} aria-label={`${a.label} ${a.score}${op ? "" : `, modificador ${a.display}`}. Como foi calculado?`}>
              <div className="stat-label">{a.label.slice(0, 3)}</div>
              <div className="stat-value">{op ? a.score : a.display}</div>
              {!op && <div className="text-xs text-stone-600">{a.score}</div>}
            </button>
          ))}
        </div>
      )}

      {c.saves.length > 0 && (
        <details className="rounded-lg bg-superficie/70 p-2" open>
          <summary className="cursor-pointer text-sm font-bold">Testes de resistência</summary>
          <ul className="mt-1 grid grid-cols-2 gap-x-4 text-sm sm:grid-cols-3">{c.saves.map((s) => <li key={s.key}><button type="button" className="underline-offset-2 hover:underline" onClick={() => setOpen(c.fields[`save.${s.key}`])}>{s.grade ? "● " : "○ "}{s.label} <strong className="tabular-nums">{s.display}</strong></button></li>)}</ul>
        </details>
      )}
      {c.skills.length > 0 && (
        <details className="rounded-lg bg-superficie/70 p-2" open>
          <summary className="cursor-pointer text-sm font-bold">Perícias</summary>
          <ul className="mt-1 grid grid-cols-1 gap-x-4 text-sm sm:grid-cols-2">{c.skills.map((s) => (
            <li key={s.key}><button type="button" className="text-left underline-offset-2 hover:underline" onClick={() => c.fields[`skill.${s.key}`] && setOpen(c.fields[`skill.${s.key}`])}>
              {s.grade ? (s.grade === "especialista" || s.grade === "expert" ? "◆ " : s.grade === "veterano" ? "◉ " : "● ") : "○ "}{s.label} <span className="text-xs text-stone-500">({s.attr})</span> <strong className="tabular-nums">{s.display}</strong>{s.grade && <span className="sr-only"> ({s.grade})</span>}
            </button></li>
          ))}</ul>
        </details>
      )}

      {c.attacks.length > 0 && (
        <div className="rounded-lg bg-superficie/70 p-2">
          <h3 className="text-sm font-bold">Ataques</h3>
          <table className="mt-1 w-full text-sm"><thead><tr className="text-left text-xs text-stone-600"><th>Nome</th><th>Acerto</th><th>Dano</th><th className="hidden sm:table-cell">Notas</th></tr></thead>
            <tbody>{c.attacks.map((a, i) => <tr key={i} className="border-t border-stone-200"><td className="py-1 font-semibold">{a.name}</td><td className="tabular-nums">{a.hit}</td><td>{a.damage}</td><td className="hidden text-xs sm:table-cell">{a.notes}</td></tr>)}</tbody></table>
        </div>
      )}

      {c.spellcasting && (
        <div className="rounded-lg bg-superficie/70 p-2 text-sm">
          <h3 className="font-bold">Conjuração ({c.spellcasting.ability})</h3>
          <div className="mt-1 flex flex-wrap gap-3">
            <button type="button" className="underline" onClick={() => setOpen(c.spellcasting!.dc)}>CD {c.spellcasting.dc.display}</button>
            <button type="button" className="underline" onClick={() => setOpen(c.spellcasting!.attack)}>Ataque {c.spellcasting.attack.display}</button>
            {c.spellcasting.cantrips && <span>Truques: {c.spellcasting.cantrips.display}</span>}
            {c.spellcasting.prepared && <button type="button" className="underline" onClick={() => setOpen(c.spellcasting!.prepared!)}>Preparadas: {c.spellcasting.prepared.pending ? "pendente" : c.spellcasting.prepared.display}</button>}
          </div>
          {c.spellcasting.slots.length > 0 && <p className="mt-1">Espaços: {c.spellcasting.slots.map((s) => `${s.level}º: ${s.total}`).join(" · ")}</p>}
          {c.spellcasting.pactSlots && <p>Pacto: {c.spellcasting.pactSlots.total} espaço(s) de {c.spellcasting.pactSlots.level}º círculo</p>}
        </div>
      )}

      {c.resources.length > 0 && (
        <div className="rounded-lg bg-superficie/70 p-2 text-sm"><h3 className="font-bold">Recursos</h3>
          <ul>{c.resources.map((r) => <li key={r.id}>{r.label}: <strong>{r.max}</strong> <span className="text-xs text-stone-600">({r.recovery})</span></li>)}</ul></div>
      )}

      {c.info.length > 0 && <dl className="grid grid-cols-1 gap-x-4 text-sm sm:grid-cols-2">{c.info.map((i, n) => <div key={n}><dt className="inline font-semibold">{i.label}: </dt><dd className="inline">{i.value}</dd></div>)}</dl>}

      {extra.length > 0 && (
        <div className="flex flex-wrap gap-2 text-xs">{extra.map((k) => <button type="button" key={k} className="rounded-full border border-stone-300 bg-superficie px-2 py-1" onClick={() => setOpen(c.fields[k])}>{c.fields[k].label}: <strong>{c.fields[k].display}</strong></button>)}</div>
      )}

      {c.features.length > 0 && (
        <div className="space-y-1 rounded-lg bg-superficie/70 p-2 text-sm">
          <h3 className="font-bold">Habilidades, ações e traços</h3>
          {c.features.map((f) => (
            <div key={f.id}><strong>{f.name}</strong>{f.homebrew && <span className="badge ml-1 bg-purple-100 text-purple-900">Homebrew{f.approvedAsHouseRule ? " aprovado" : ""}</span>}{f.origin === "ia" && <span className="badge ml-1 bg-sky-100 text-sky-900">Sugestão da IA</span>}
              <span className="text-stone-700"> {f.text.length > 220 ? f.text.slice(0, 220) + "…" : f.text}</span>
              {f.citation && <a className="ml-1 text-xs underline" href={`/livros/${f.citation.bookId}?pagina=${f.citation.pageIndex}`} target="_blank" rel="noreferrer">Ver fonte</a>}
            </div>
          ))}
        </div>
      )}

      {c.assumptions.length > 0 && <div className="text-xs text-stone-600"><p className="font-semibold">Premissas das estimativas:</p><ul className="list-disc pl-4">{c.assumptions.map((a, i) => <li key={i}>{a}</li>)}</ul></div>}

      <CalcDialog f={open} onClose={() => setOpen(null)} doc={doc} upd={upd} />
    </div>
  );
}

function StatBox({ f, onExplain }: { f: CalcField; onExplain: () => void }) {
  const icon = ["hp", "pv"].includes(f.key) ? <IconHeart className="h-4 w-4 text-sangue-600" /> : ["ac", "defesa"].includes(f.key) ? <IconShield className="h-4 w-4 text-verde-700" /> : null;
  return (
    <div className={`stat relative ${f.override ? "border-cobre-500" : ""} ${f.pending ? "border-amber-400 bg-amber-50" : ""}`} data-testid={`stat-${f.key}`}>
      <div className="stat-label flex items-center justify-center gap-1">{icon}{f.label}</div>
      <div className={`stat-value ${f.display.length > 7 ? "text-lg leading-tight" : ""}`}>{f.pending ? "—" : f.display}</div>
      {f.override && <div className="text-[10px] font-semibold text-cobre-600">ajuste do mestre</div>}
      {f.pending && <div className="text-[10px] font-semibold text-amber-800">pendente</div>}
      <button type="button" onClick={onExplain} className="mt-1 text-[11px] font-semibold text-verde-800 underline">Como foi calculado?</button>
    </div>
  );
}

/** Explica um valor: partes, origem de cada modificador e total; permite ajuste manual do mestre com motivo. */
export function CalcDialog({ f, onClose, doc, upd }: { f: CalcField | null; onClose: () => void; doc: SheetDoc; upd?: Upd }) {
  const [value, setValue] = useState("");
  const [reason, setReason] = useState("");
  const [err, setErr] = useState("");
  return (
    <Dialog open={!!f} onClose={() => { setErr(""); onClose(); }} title={f ? `Como foi calculado? ${f.label}` : ""}>
      {f && (
        <div className="space-y-3 text-sm">
          {f.pending ? <p className="rounded bg-amber-100 p-2 text-amber-950">{f.pending}</p> : null}
          {f.parts.length > 0 && (
            <table className="w-full"><thead><tr className="text-left text-xs text-stone-600"><th>Parte</th><th className="text-right">Valor</th><th className="pl-2">Origem</th></tr></thead>
              <tbody>{f.parts.map((p, i) => <tr key={i} className="border-t border-stone-200"><td className="py-1">{p.label}</td><td className="text-right tabular-nums">{typeof p.value === "number" && p.value >= 0 && i > 0 ? `+${p.value}` : p.value}</td><td className="pl-2 text-xs text-stone-600">{p.source ?? "—"}</td></tr>)}
                <tr className="border-t-2 border-stone-400 font-bold"><td>Total calculado</td><td className="text-right tabular-nums">{f.computed ?? "—"}</td><td /></tr></tbody></table>
          )}
          {f.formula && <p className="text-xs text-stone-600">Fórmula: {f.formula}</p>}
          {f.manual && <p className="rounded bg-sky-50 p-2">Valor manual: <strong>{f.manual.value}</strong> — origem: {f.manual.origin || "não informada"}</p>}
          {f.override && (
            <div className="rounded border border-cobre-500 bg-marfim-100 p-2">
              <p>Ajuste do mestre: <strong>{String(f.override.value)}</strong> (calculado: {String(f.computed ?? "—")})</p>
              <p className="text-xs">Motivo: {f.override.reason}</p>
              {upd && <button type="button" className="btn-secondary btn-sm mt-2" onClick={() => { upd((d) => { delete d.overrides[f.key]; }); onClose(); }}>Remover ajuste e voltar ao cálculo</button>}
            </div>
          )}
          {upd && (
            <form className="space-y-2 border-t border-stone-200 pt-3" onSubmit={(e) => {
              e.preventDefault();
              if (!reason.trim()) { setErr("Informe o motivo do ajuste."); return; }
              const n = Number(value.replace(",", "."));
              upd((d) => { d.overrides[f.key] = { value: value.trim() !== "" && Number.isFinite(n) ? n : value, reason: reason.trim(), by: "mestre", at: new Date().toISOString() }; });
              setValue(""); setReason(""); setErr(""); onClose();
            }}>
              <p className="font-semibold">Ajuste manual do mestre</p>
              <p className="text-xs text-stone-600">O valor calculado continua guardado; o ajuste aparece marcado na ficha e no PDF com o motivo.</p>
              <div className="grid gap-2 sm:grid-cols-2">
                <div><label className="label" htmlFor="ov-v">Novo valor</label><input id="ov-v" className="input" required value={value} onChange={(e) => setValue(e.target.value)} /></div>
                <div><label className="label" htmlFor="ov-r">Motivo</label><input id="ov-r" className="input" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Ex.: bênção da campanha" /></div>
              </div>
              {err && <p className="text-xs text-red-800" role="alert">{err}</p>}
              <button className="btn-primary btn-sm">Aplicar ajuste</button>
            </form>
          )}
          <p className="text-xs text-stone-500">Regras: {doc.system === "dnd" ? "base integrada SRD (CC-BY-4.0)" : "fórmulas de Ordem Paranormal implementadas"} · versão {doc.version}</p>
        </div>
      )}
    </Dialog>
  );
}
