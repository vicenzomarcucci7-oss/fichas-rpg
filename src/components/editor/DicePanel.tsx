"use client";
import { useState } from "react";
import type { SheetDoc } from "@/rules/doc";
import type { Computed } from "@/rules/computed";
import { ABILITIES, CLASS_BY_ID, type Ab } from "@/rules/dnd/data";
import { DICE, roll4d6DropLowest, rollD20, rollDice, rollExpression, rollOpTest, type Roll } from "@/rules/dice";
import { Notice } from "../ui";
import type { Upd } from "./common";

/** Aba "Rolar dados": rola dentro do app e, quando faz sentido, aplica o resultado na ficha. */
export function DicePanel({ doc, upd, c }: { doc: SheetDoc; upd: Upd; c: Computed }) {
  const [history, setHistory] = useState<Roll[]>([]);
  const [count, setCount] = useState(1);
  const [mod, setMod] = useState(0);
  const [expr, setExpr] = useState("");
  const [exprErr, setExprErr] = useState("");
  const [attrRolls, setAttrRolls] = useState<Roll[] | null>(null);
  const [hpRolls, setHpRolls] = useState<Roll[] | null>(null);
  const [opAttr, setOpAttr] = useState(c.abilities[0]?.key ?? "");
  const [opBonus, setOpBonus] = useState(0);
  const [applied, setApplied] = useState("");
  const op = doc.system === "op";

  const push = (r: Roll | Roll[]) => setHistory((h) => [...(Array.isArray(r) ? r : [r]).slice().reverse(), ...h].slice(0, 30));
  const num = (v: string) => (Number.isFinite(Number(v)) ? Math.trunc(Number(v)) : 0);

  const pc = doc.kind === "dnd_pc" ? doc : null;
  const cls = pc ? CLASS_BY_ID[pc.build.classId] : undefined;

  function applyAttributes() {
    if (!attrRolls) return;
    upd((d) => {
      if (d.kind !== "dnd_pc") return;
      d.build.abilityMethod = "rolado";
      d.build.baseAbilities = Object.fromEntries(ABILITIES.map((a, i) => [a.key, attrRolls[i].total])) as Record<Ab, number>;
    });
    setApplied("Atributos aplicados na ordem FOR, DES, CON, INT, SAB, CAR. Para trocar a ordem, ajuste os valores na etapa Atributos.");
  }
  function applyHp() {
    if (!hpRolls || !pc) return;
    if (pc.build.hpRolls.length > 0 && !window.confirm("Esta ficha já tem resultados de vida rolada guardados. Substituir pelos novos?")) return;
    upd((d) => {
      if (d.kind !== "dnd_pc") return;
      d.build.hpMethod = "rolado";
      d.build.hpRolls = hpRolls.map((r) => r.total);
    });
    setApplied("Vida rolada guardada na ficha. Os pontos de vida foram recalculados.");
  }

  return (
    <div className="space-y-6">
      <p className="text-sm text-stone-700">Role aqui mesmo, sem sair da ficha. Os resultados que você aplicar ficam guardados e o app nunca rola de novo por conta própria.</p>

      <section aria-labelledby="dados-livre" className="space-y-3">
        <h3 id="dados-livre" className="font-semibold">Rolagem livre</h3>
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-24"><label className="label" htmlFor="dados-qtd">Quantidade</label>
            <input id="dados-qtd" className="input" type="number" min={1} max={100} value={count} onChange={(e) => setCount(Math.max(1, Math.min(100, num(e.target.value) || 1)))} /></div>
          <div className="w-28"><label className="label" htmlFor="dados-mod">Modificador</label>
            <input id="dados-mod" className="input" type="number" value={mod} onChange={(e) => setMod(num(e.target.value))} /></div>
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Escolha o dado">
          {DICE.map((s) => <button key={s} type="button" className="btn-secondary min-w-16" onClick={() => push(rollDice(count, s, mod))}>{count > 1 ? count : ""}d{s}</button>)}
        </div>
        <form className="flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); const r = rollExpression(expr); if (!r) { setExprErr("Expressão não reconhecida. Use algo como 2d6+3 ou 1d8+1d6."); return; } setExprErr(""); push(r); }}>
          <div className="min-w-48 flex-1"><label className="label" htmlFor="dados-expr">Expressão</label>
            <input id="dados-expr" className="input" value={expr} onChange={(e) => setExpr(e.target.value)} placeholder="Ex.: 2d6+3 ou 1d8+1d6" aria-describedby={exprErr ? "dados-expr-erro" : undefined} /></div>
          <button type="submit" className="btn-primary">Rolar expressão</button>
          {exprErr && <p id="dados-expr-erro" className="w-full text-sm text-red-800">{exprErr}</p>}
        </form>
      </section>

      {!op && (
        <section aria-labelledby="dados-d20" className="space-y-3 border-t border-stone-200 pt-4">
          <h3 id="dados-d20" className="font-semibold">Teste com d20</h3>
          <p className="text-sm text-stone-600">Usa o modificador acima ({mod >= 0 ? `+${mod}` : mod}).</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn-secondary" onClick={() => push(rollD20("normal", mod))}>d20</button>
            <button type="button" className="btn-secondary" onClick={() => push(rollD20("vantagem", mod))}>d20 com vantagem</button>
            <button type="button" className="btn-secondary" onClick={() => push(rollD20("desvantagem", mod))}>d20 com desvantagem</button>
          </div>
        </section>
      )}

      {op && (
        <section aria-labelledby="dados-op" className="space-y-3 border-t border-stone-200 pt-4">
          <h3 id="dados-op" className="font-semibold">Teste de Ordem Paranormal</h3>
          <p className="text-sm text-stone-600">Rola um d20 para cada ponto do atributo e fica com o maior. Com atributo 0, rola 2d20 e fica com o menor.</p>
          <div className="flex flex-wrap items-end gap-3">
            {c.abilities.length > 0 && (
              <div className="w-44"><label className="label" htmlFor="dados-op-attr">Atributo</label>
                <select id="dados-op-attr" className="input" value={opAttr} onChange={(e) => setOpAttr(e.target.value)}>
                  {c.abilities.map((a) => <option key={a.key} value={a.key}>{a.label} ({a.score})</option>)}
                </select></div>
            )}
            <div className="w-28"><label className="label" htmlFor="dados-op-bonus">Bônus</label>
              <input id="dados-op-bonus" className="input" type="number" value={opBonus} onChange={(e) => setOpBonus(num(e.target.value))} /></div>
            <button type="button" className="btn-primary" onClick={() => push(rollOpTest(c.abilities.find((a) => a.key === opAttr)?.score ?? 1, opBonus))}>Rolar teste</button>
          </div>
        </section>
      )}

      {pc && (
        <section aria-labelledby="dados-atr" className="space-y-3 border-t border-stone-200 pt-4">
          <h3 id="dados-atr" className="font-semibold">Gerar atributos (4d6, descarta o menor)</h3>
          <button type="button" className="btn-secondary" onClick={() => { const r = Array.from({ length: 6 }, () => roll4d6DropLowest()); setAttrRolls(r); push(r); setApplied(""); }}>Rolar os 6 valores</button>
          {attrRolls && (
            <div className="space-y-2" data-testid="dice-attrs">
              <ul className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                {attrRolls.map((r, i) => (
                  <li key={i} className="stat"><span className="stat-label">{ABILITIES[i].short}</span><span className="stat-value block">{r.total}</span><Dice r={r} small /></li>
                ))}
              </ul>
              <button type="button" className="btn-primary" onClick={applyAttributes}>Usar nos atributos</button>
            </div>
          )}
        </section>
      )}

      {pc && cls && pc.build.level > 1 && (
        <section aria-labelledby="dados-pv" className="space-y-3 border-t border-stone-200 pt-4">
          <h3 id="dados-pv" className="font-semibold">Vida rolada (níveis 2 a {pc.build.level}, d{cls.hitDie})</h3>
          <button type="button" className="btn-secondary" onClick={() => { const r = Array.from({ length: pc.build.level - 1 }, () => rollDice(1, cls.hitDie)); setHpRolls(r); push(r); setApplied(""); }}>Rolar a vida</button>
          {hpRolls && (
            <div className="space-y-2" data-testid="dice-hp">
              <p className="text-sm">{hpRolls.map((r, i) => `nível ${i + 2}: ${r.total}`).join(" · ")}</p>
              <button type="button" className="btn-primary" onClick={applyHp}>Usar como vida rolada</button>
            </div>
          )}
        </section>
      )}

      {applied && <Notice kind="ok">{applied}</Notice>}

      <section aria-labelledby="dados-hist" className="space-y-2 border-t border-stone-200 pt-4">
        <div className="flex items-center justify-between"><h3 id="dados-hist" className="font-semibold">Últimas rolagens</h3>
          {history.length > 0 && <button type="button" className="btn-ghost btn-sm" onClick={() => setHistory([])}>Limpar</button>}</div>
        {history.length === 0 ? <p className="text-sm text-stone-600">Nenhuma rolagem ainda.</p> : (
          <ol className="space-y-2" aria-live="polite" data-testid="dice-history">
            {history.map((r, i) => (
              <li key={history.length - i} className={`flex flex-wrap items-center gap-3 rounded-lg border p-2 ${i === 0 ? "border-cobre-500 bg-marfim-100" : "border-stone-200"}`}>
                <span className="min-w-12 text-center font-[family-name:var(--font-display)] text-2xl font-bold tabular-nums">{r.total}</span>
                <span className="text-sm text-stone-700">{r.label}{r.note ? ` · ${r.note}` : ""}</span>
                <Dice r={r} />
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}

function Dice({ r, small }: { r: Roll; small?: boolean }) {
  return (
    <span className={`flex flex-wrap gap-1 ${small ? "mt-1 justify-center" : ""}`} aria-label={`Dados: ${r.dice.map((d) => `${d.value}${d.dropped ? " descartado" : ""}`).join(", ")}`}>
      {r.dice.slice(0, 20).map((d, i) => (
        <span key={i} className={`inline-flex min-w-6 items-center justify-center rounded border px-1 text-xs tabular-nums ${d.dropped ? "border-stone-300 text-stone-500 line-through" : "border-stone-400 text-stone-900"}`}>{d.value}</span>
      ))}
      {r.dice.length > 20 && <span className="text-xs text-stone-600">+{r.dice.length - 20}</span>}
    </span>
  );
}
