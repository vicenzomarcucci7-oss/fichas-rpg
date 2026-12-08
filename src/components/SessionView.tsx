"use client";
import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { apiFetch } from "@/lib/fetcher";
import { computeSheet, sessionMaxima } from "@/rules";
import type { SessionState, SheetDoc } from "@/rules/doc";
import { Notice, SystemBadge } from "./ui";
import { IconHeart, IconShield } from "./icons";

/** Modo de sessão: registra dano, cura e gastos sem alterar os máximos da ficha. */
export function SessionView({ id, doc, initial }: { id: string; doc: SheetDoc; initial: SessionState }) {
  const c = useMemo(() => computeSheet(doc), [doc]);
  const max = sessionMaxima(doc, c);
  const [s, setS] = useState<SessionState>(initial);
  const [amount, setAmount] = useState(1);
  const [msg, setMsg] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const op = doc.system === "op";

  const hp = s.hpCurrent ?? max.hp ?? 0;
  const pe = s.peCurrent ?? max.pe ?? 0;
  const san = s.sanCurrent ?? max.san ?? 0;

  function commit(next: SessionState) {
    setS(next);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      try { await apiFetch(`/api/sheets/${id}`, { method: "PUT", json: { sessionState: next } }); setMsg({ kind: "ok", text: "Estado da sessão salvo." }); }
      catch (e) { setMsg({ kind: "error", text: (e as Error).message }); }
    }, 400);
  }
  const log = (kind: string, text: string, n?: number) => [...s.log, { at: new Date().toISOString(), kind, amount: n, text }].slice(-200);

  function damage(n: number) {
    let rest = n;
    let temp = s.tempHp;
    const absorbed = Math.min(temp, rest);
    temp -= absorbed;
    rest -= absorbed;
    const nh = hp - rest;
    commit({ ...s, tempHp: temp, hpCurrent: nh, log: log("dano", `Dano ${n}${absorbed ? ` (${absorbed} absorvido por PV temporários)` : ""} → ${nh}`, n) });
  }
  function heal(n: number) {
    const nh = Math.min(max.hp ?? hp + n, hp + n);
    commit({ ...s, hpCurrent: nh, log: log("cura", `Cura ${n} → ${nh}`, n) });
  }
  function spend(res: "pe" | "san", n: number) {
    const cur = res === "pe" ? pe : san;
    const nv = cur - n;
    commit({ ...s, [res === "pe" ? "peCurrent" : "sanCurrent"]: nv, log: log(res, `${res === "pe" ? "PE" : "Sanidade"} ${n >= 0 ? "-" : "+"}${Math.abs(n)} → ${nv}`, n) });
  }

  const hpLabel = op ? "PV" : "PV";
  const def = op ? c.fields["defesa"] : c.fields["ac"];
  return (
    <div className="mx-auto max-w-5xl space-y-4 px-4 py-4" data-system={doc.system}>
      <header className={`flex flex-wrap items-center gap-3 rounded-xl px-4 py-3 border-b-2 border-cobre-500 ${op ? "bg-grafite-900 text-papel-100" : "bg-verde-900 text-marfim-50"}`}>
        <div className="flex-1"><SystemBadge system={doc.system} /><h1 className="font-[family-name:var(--font-display)] text-2xl font-bold">{c.title}</h1><p className="text-xs opacity-80">{c.subtitle} · Modo de sessão</p></div>
        <Link href={`/fichas/${id}`} className="btn-secondary btn-sm">Voltar ao editor</Link>
      </header>
      {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}

      <section className="grid gap-3 sm:grid-cols-3" aria-label="Valores atuais">
        <div className="card text-center" data-testid="hp-box">
          <p className="stat-label flex items-center justify-center gap-1"><IconHeart className="h-4 w-4 text-sangue-600" /> {hpLabel} atuais</p>
          <p className="text-5xl font-bold tabular-nums" aria-live="polite">{hp}<span className="text-xl text-stone-500"> / {max.hp ?? "—"}</span></p>
          {s.tempHp > 0 && <p className="text-sm">+{s.tempHp} temporários</p>}
        </div>
        <div className="card text-center"><p className="stat-label flex items-center justify-center gap-1"><IconShield className="h-4 w-4" /> {op ? "Defesa" : "CA"}</p><p className="text-5xl font-bold tabular-nums">{def?.display ?? "—"}</p></div>
        {op && doc.kind === "op_agent" ? (
          <div className="card text-center" data-testid="pe-box"><p className="stat-label">PE · Sanidade</p><p className="text-3xl font-bold tabular-nums">{pe}<span className="text-base text-stone-500">/{max.pe ?? "—"}</span> · {san}<span className="text-base text-stone-500">/{max.san ?? "—"}</span></p><p className="text-xs">Limite por turno: {c.fields["peLimit"]?.display}</p></div>
        ) : (
          <div className="card text-center"><p className="stat-label">Iniciativa · Deslocamento</p><p className="text-3xl font-bold">{c.fields["init"]?.display ?? c.fields["dt"]?.display ?? "—"} · {c.fields["speed"]?.display ?? c.fields["deslocamento"]?.display ?? "—"}</p></div>
        )}
      </section>

      <section className="card space-y-3" aria-labelledby="sess-acoes">
        <h2 id="sess-acoes" className="h2 text-lg">Registrar</h2>
        <div className="flex flex-wrap items-end gap-2">
          <div><label className="label" htmlFor="qtd">Quantidade</label><input id="qtd" type="number" min={0} inputMode="numeric" className="input w-28 text-lg" value={amount} onChange={(e) => setAmount(Math.max(0, Number(e.target.value) || 0))} /></div>
          <button type="button" className="btn-danger min-h-12" onClick={() => damage(amount)}>Dano</button>
          <button type="button" className="btn-primary min-h-12" onClick={() => heal(amount)}>Cura</button>
          <button type="button" className="btn-secondary min-h-12" onClick={() => commit({ ...s, tempHp: amount, log: log("temp", `PV temporários = ${amount}`, amount) })}>Definir PV temporários</button>
          {doc.kind === "op_agent" && <>
            <button type="button" className="btn-op min-h-12" onClick={() => spend("pe", amount)}>Gastar PE</button>
            <button type="button" className="btn-secondary min-h-12" onClick={() => spend("pe", -amount)}>Recuperar PE</button>
            <button type="button" className="btn-op min-h-12" onClick={() => spend("san", amount)}>Perder Sanidade</button>
            <button type="button" className="btn-secondary min-h-12" onClick={() => spend("san", -amount)}>Recuperar Sanidade</button>
          </>}
        </div>
        <p className="hint">Os máximos da ficha não mudam. Valores negativos são permitidos (ex.: morrendo).</p>
      </section>

      {c.attacks.length > 0 && (
        <section className="card"><h2 className="h2 text-lg">Ataques e ações</h2>
          <ul className="mt-2 divide-y divide-stone-200">{c.attacks.map((a, i) => <li key={i} className="flex flex-wrap justify-between gap-2 py-2 text-lg"><strong>{a.name}</strong><span className="tabular-nums">{a.hit} · {a.damage}</span>{a.notes && <span className="w-full text-xs text-stone-600">{a.notes}</span>}</li>)}</ul>
          {c.features.filter((f) => ["acao", "reacao", "acao_bonus", "acao_lendaria"].includes(f.category)).map((f) => <p key={f.id} className="mt-1 text-sm"><strong>{f.name}.</strong> {f.text}</p>)}
        </section>
      )}

      {(c.resources.length > 0 || c.spellcasting?.slots.length) && (
        <section className="card space-y-2"><h2 className="h2 text-lg">Recursos</h2>
          {c.resources.map((r) => {
            const used = s.resourcesUsed[r.id] ?? 0;
            return (
              <div key={r.id} className="flex flex-wrap items-center gap-2">
                <span className="min-w-40 font-semibold">{r.label}</span>
                <span className="tabular-nums" aria-live="polite">{Math.max(0, r.max - used)} / {r.max}</span>
                <button type="button" className="btn-secondary btn-sm" disabled={used >= r.max} onClick={() => commit({ ...s, resourcesUsed: { ...s.resourcesUsed, [r.id]: used + 1 }, log: log("recurso", `${r.label}: usado (${r.max - used - 1} restantes)`) })}>Usar</button>
                <button type="button" className="btn-ghost btn-sm" disabled={used === 0} onClick={() => commit({ ...s, resourcesUsed: { ...s.resourcesUsed, [r.id]: used - 1 } })}>Desfazer</button>
                <span className="text-xs text-stone-600">{r.recovery}</span>
              </div>
            );
          })}
          {c.spellcasting?.slots.map((sl) => {
            const k = `slot${sl.level}`;
            const used = s.slotsUsed[k] ?? 0;
            return (
              <div key={k} className="flex flex-wrap items-center gap-2">
                <span className="min-w-40 font-semibold">Espaços de {sl.level}º círculo</span>
                <span className="tabular-nums">{sl.total - used} / {sl.total}</span>
                <button type="button" className="btn-secondary btn-sm" disabled={used >= sl.total} onClick={() => commit({ ...s, slotsUsed: { ...s.slotsUsed, [k]: used + 1 }, log: log("magia", `Espaço de ${sl.level}º usado`) })}>Usar</button>
                <button type="button" className="btn-ghost btn-sm" disabled={used === 0} onClick={() => commit({ ...s, slotsUsed: { ...s.slotsUsed, [k]: used - 1 } })}>Desfazer</button>
              </div>
            );
          })}
          <button type="button" className="btn-secondary btn-sm" onClick={() => commit({ ...s, resourcesUsed: {}, slotsUsed: {}, log: log("descanso", "Recursos e espaços restaurados (descanso)") })}>Descanso: restaurar recursos</button>
        </section>
      )}

      <section className="card space-y-2">
        <label className="label" htmlFor="cond">Condições e anotações da sessão</label>
        <textarea id="cond" className="input min-h-16" value={s.conditions} onChange={(e) => commit({ ...s, conditions: e.target.value })} />
        <div className="flex gap-2"><button type="button" className="btn-ghost btn-sm" onClick={() => commit({ ...s, hpCurrent: null, tempHp: 0, peCurrent: null, sanCurrent: null, resourcesUsed: {}, slotsUsed: {}, log: log("reinicio", "Estado reiniciado para os máximos") })}>Reiniciar para os máximos</button></div>
        {s.log.length > 0 && <details><summary className="cursor-pointer text-sm font-semibold">Histórico ({s.log.length})</summary><ol className="mt-1 max-h-60 overflow-y-auto text-xs">{[...s.log].reverse().map((l, i) => <li key={i}>{new Date(l.at).toLocaleString("pt-BR")} — {l.text}</li>)}</ol></details>}
      </section>
    </div>
  );
}
