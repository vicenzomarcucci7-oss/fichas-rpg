"use client";
import { uid, type Feature, type SheetDoc } from "@/rules/doc";
import { IconLock } from "../icons";
import type { Upd } from "./common";

const CATS: Record<Feature["category"], string> = { habilidade: "Habilidade", magia: "Magia", ritual: "Ritual", acao: "Ação", reacao: "Reação", acao_bonus: "Ação bônus", acao_lendaria: "Ação lendária", traco: "Traço", poder: "Poder", equipamento: "Equipamento" };
const ORIGINS: Record<Feature["origin"], string> = { regra: "Regra integrada", livro: "Livro da mesa", homebrew: "Regra da casa", ia: "Sugestão da IA", manual: "Escrita à mão" };

export function FeaturesEditor({ doc, upd, onReview, reviewing }: { doc: SheetDoc; upd: Upd; onReview?: (id: string) => void; reviewing?: string | null }) {
  const setF = (i: number, patch: Partial<Feature>) => upd((d) => { d.features[i] = { ...d.features[i], ...patch }; });
  const defaultCat: Feature["category"] = doc.kind === "op_agent" ? "poder" : doc.kind === "dnd_pc" ? "habilidade" : "acao";
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-secondary btn-sm" onClick={() => upd((d) => { d.features.push({ id: uid("f"), name: "Nova habilidade", text: "", category: defaultCat, origin: "manual", homebrew: false, approvedAsHouseRule: false, locked: false }); })}>Adicionar habilidade</button>
        {doc.kind === "op_agent" && <button type="button" className="btn-secondary btn-sm" onClick={() => upd((d) => { d.features.push({ id: uid("f"), name: "Novo ritual", text: "", category: "ritual", level: 1, origin: "manual", homebrew: false, approvedAsHouseRule: false, locked: false }); })}>Adicionar ritual</button>}
        {doc.kind === "dnd_pc" && <button type="button" className="btn-secondary btn-sm" onClick={() => upd((d) => { d.features.push({ id: uid("f"), name: "Nova magia", text: "", category: "magia", level: 1, origin: "manual", homebrew: false, approvedAsHouseRule: false, locked: false }); })}>Adicionar magia</button>}
      </div>
      {doc.features.length === 0 && <p className="text-sm text-stone-600">Nenhuma habilidade escrita. As habilidades automáticas da classe, espécie e origem aparecem na prévia.</p>}
      {doc.features.map((f, i) => (
        <fieldset key={f.id} className={`space-y-2 rounded-lg border p-3 ${f.homebrew ? "border-purple-300 bg-purple-50/50" : "border-stone-200"}`}>
          <legend className="px-1 text-sm font-semibold">{f.name || "Sem nome"} <span className="text-xs font-normal text-stone-600">· {ORIGINS[f.origin]}</span></legend>
          <div className="grid gap-2 sm:grid-cols-3">
            <div className="sm:col-span-2"><label className="label" htmlFor={`fn-${f.id}`}>Nome</label><input id={`fn-${f.id}`} className="input" value={f.name} onChange={(e) => setF(i, { name: e.target.value })} /></div>
            <div><label className="label" htmlFor={`fc-${f.id}`}>Categoria</label>
              <select id={`fc-${f.id}`} className="input" value={f.category} onChange={(e) => setF(i, { category: e.target.value as Feature["category"] })}>{Object.entries(CATS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
          </div>
          <div><label className="label" htmlFor={`ft-${f.id}`}>Descrição e efeito</label><textarea id={`ft-${f.id}`} className="input min-h-24" value={f.text} onChange={(e) => setF(i, { text: e.target.value })} /></div>
          {(f.category === "magia" || f.category === "ritual") && (
            <div className="w-40"><label className="label" htmlFor={`fl-${f.id}`}>{f.category === "ritual" ? "Círculo" : "Círculo da magia"}</label><input id={`fl-${f.id}`} type="number" min={0} max={9} className="input" value={f.level ?? 0} onChange={(e) => setF(i, { level: Number(e.target.value) })} /></div>
          )}
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-5 w-5" checked={f.homebrew} onChange={(e) => setF(i, { homebrew: e.target.checked, origin: e.target.checked ? "homebrew" : f.origin === "homebrew" ? "manual" : f.origin })} /> É homebrew (regra criada, sem fonte nos livros)</label>
          {f.homebrew && (
            <div className="grid gap-2 rounded bg-superficie p-2 sm:grid-cols-2">
              <p className="text-xs text-purple-900 sm:col-span-2">Homebrew deve informar efeito, custo, duração, limites e recuperação.</p>
              {(["cost", "duration", "limits", "recovery"] as const).map((k) => (
                <div key={k}><label className="label text-xs" htmlFor={`f${k}-${f.id}`}>{{ cost: "Custo", duration: "Duração", limits: "Limites", recovery: "Recuperação" }[k]}</label><input id={`f${k}-${f.id}`} className="input" value={f[k] ?? ""} onChange={(e) => setF(i, { [k]: e.target.value || undefined })} /></div>
              ))}
              <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" className="h-5 w-5" checked={f.approvedAsHouseRule} onChange={(e) => setF(i, { approvedAsHouseRule: e.target.checked })} /> Aprovada pelo mestre como regra da casa</label>
            </div>
          )}
          {f.citation && <p className="text-xs">Fonte: {f.citation.bookTitle}, página do arquivo {f.citation.pageIndex}{f.citation.printedLabel ? ` (impressa: ${f.citation.printedLabel})` : " (numeração impressa não identificada)"} · <a className="underline" href={`/livros/${f.citation.bookId}?pagina=${f.citation.pageIndex}`} target="_blank" rel="noreferrer">Ver fonte</a></p>}
          <div className="flex flex-wrap items-center gap-2">
            <label className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border px-2 text-xs ${f.locked ? "border-cobre-500 bg-marfim-100 text-cobre-600" : "border-stone-300 text-stone-600"}`}>
              <input type="checkbox" className="h-4 w-4" checked={f.locked} onChange={(e) => setF(i, { locked: e.target.checked })} /><IconLock className="h-3.5 w-3.5" /> Confirmada (a IA não altera)
            </label>
            {onReview && <button type="button" className="btn-ghost btn-sm" disabled={!!reviewing} onClick={() => onReview(f.id)}>{reviewing === f.id ? "Revisando…" : "Revisar com IA"}</button>}
            <button type="button" className="btn-danger btn-sm" onClick={() => upd((d) => { d.features.splice(i, 1); })}>Remover</button>
          </div>
        </fieldset>
      ))}
    </div>
  );
}
