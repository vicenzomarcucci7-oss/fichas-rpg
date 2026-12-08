"use client";
import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/fetcher";
import { applyProposal, type Proposal } from "@/lib/ai/apply";
import type { SheetDoc } from "@/rules/doc";
import { Notice } from "../ui";
import { IconSpark } from "../icons";

const LABELS: Record<string, string> = {
  level: "Nível", speciesId: "Espécie", classId: "Classe", subclass: "Subclasse", backgroundId: "Antecedente", baseAbilities: "Atributos", originBonuses: "Aumentos de origem",
  skillChoices: "Perícias", weapons: "Armas", armorId: "Armadura", shield: "Escudo", equipment: "Equipamento", languages: "Idiomas", alignment: "Tendência", feats: "Talentos",
  nex: "NEX", originId: "Origem", trilha: "Trilha", attributes: "Atributos", trainedSkills: "Perícias treinadas", classChoices: "Escolhas de classe", attacks: "Ataques", protection: "Proteção",
  veteranSkills: "Perícias veteranas", attrIncreases: "Aumentos por NEX", size: "Tamanho", creatureType: "Tipo", senses: "Sentidos", speed: "Deslocamento", defenses: "Defesas", targetCR: "ND",
  vd: "VD", element: "Elemento", resistances: "Resistências", enigma: "Enigma de Medo", presence: "Presença perturbadora", saves: "Resistências", skills: "Perícias",
};
const AB: Record<string, string> = { str: "FOR", dex: "DES", con: "CON", int: "INT", wis: "SAB", cha: "CAR", agi: "AGI", for: "FOR", pre: "PRE", vig: "VIG" };
function describeValue(v: unknown): string {
  if (Array.isArray(v)) return v.map((x) => (typeof x === "object" && x ? (x as { name?: string }).name ?? JSON.stringify(x) : String(x))).join(", ") || "—";
  if (v && typeof v === "object") return Object.entries(v as Record<string, unknown>).filter(([, x]) => x !== undefined && x !== "").map(([k, x]) => `${AB[k] ?? k} ${typeof x === "object" ? describeValue(x) : x}`).join(", ");
  if (typeof v === "boolean") return v ? "sim" : "não";
  return String(v);
}
function describePatch(p: Record<string, unknown>): string[] {
  return Object.entries(p).map(([k, v]) => `${LABELS[k] ?? k}: ${describeValue(v)}`.slice(0, 220));
}

type Status = { available: boolean; provider: string | null; simulated: boolean; reason: string; usedToday: number; dailyLimit: number };

/**
 * Painel de IA: só chama a IA por clique. Mostra a proposta antes de aplicar.
 * Se a IA falhar, o pedido e os dados ficam preservados e a edição manual continua.
 */
export function AiPanel({ sheetId, doc, setDoc, autoIdea, onAutoDone, proposal, setProposal, busy, setBusy }: {
  sheetId: string; doc: SheetDoc; setDoc: (d: SheetDoc) => void; autoIdea?: string | null; onAutoDone?: () => void;
  proposal: Proposal | null; setProposal: (p: Proposal | null) => void; busy: string | null; setBusy: (b: string | null) => void;
}) {
  const [status, setStatus] = useState<Status | null>(null);
  const [idea, setIdea] = useState(doc.concept || doc.adaptation?.reference || "");
  const [focus, setFocus] = useState("");
  const [error, setError] = useState("");
  const [accept, setAccept] = useState<string[]>([]);
  const [applyBuild, setApplyBuild] = useState(true);

  useEffect(() => { apiFetch<Status>("/api/ai/status").then(setStatus).catch(() => setStatus(null)); }, [proposal]);
  useEffect(() => { setAccept(proposal?.features.map((f) => f.id) ?? []); }, [proposal]);
  useEffect(() => {
    if (autoIdea && status?.available) { generate(autoIdea); onAutoDone?.(); }
    else if (autoIdea && status && !status.available) { setError(status.reason + " Seu pedido foi guardado no conceito da ficha."); onAutoDone?.(); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoIdea, status]);

  async function call(task: "generate" | "suggest", body: Record<string, unknown>) {
    setBusy(task);
    setError("");
    try {
      const r = await apiFetch<{ proposal: Proposal }>(`/api/ai/${task}`, { method: "POST", json: { sheetId, doc, ...body } });
      setProposal(r.proposal);
    } catch (e) {
      setError(`${(e as Error).message} Nada foi perdido: o pedido e a ficha continuam aqui e a edição manual segue disponível.`);
    } finally {
      setBusy(null);
    }
  }
  const generate = (text: string) => call("generate", { idea: text });

  function apply() {
    if (!proposal) return;
    setDoc(applyProposal(doc, proposal, { acceptFeatureIds: accept, applyBuild }));
    setProposal(null);
  }

  return (
    <div className="space-y-4">
      {status && (
        <Notice kind={status.available ? (status.simulated ? "warn" : "info") : "warn"}>
          {status.available ? (status.simulated ? <><strong>Modo demonstração:</strong> respostas SIMULADAS, sem IA real.</> : "IA disponível.") : status.reason}
          {status.available && <span className="ml-1 text-xs">Uso nas últimas 24 h: {status.usedToday} de {status.dailyLimit}.</span>}
        </Notice>
      )}
      <p className="text-xs text-stone-600">A IA interpreta a ideia e sugere escolhas e textos. Cálculos, validação, busca nos livros, PDF e salvamento são feitos por código. Campos confirmados (cadeado) não são alterados. Modo da mesa: {doc.aiRulesMode === "livros" ? "somente regras dos livros" : "regras da casa permitidas"}.</p>

      <div className="space-y-2">
        <label className="label" htmlFor="ai-idea">Gerar a partir de uma ideia</label>
        <textarea id="ai-idea" className="input min-h-20" value={idea} onChange={(e) => setIdea(e.target.value)} placeholder="Ex.: Zoro, espadachim de três espadas" />
        <button type="button" className="btn-primary" disabled={!!busy || !status?.available || idea.trim().length < 3} onClick={() => generate(idea)}><IconSpark className="h-4 w-4" />{busy === "generate" ? "Gerando proposta…" : "Gerar proposta"}</button>
      </div>
      <div className="space-y-2 border-t border-stone-200 pt-3">
        <label className="label" htmlFor="ai-focus">Sugerir habilidades (mantém atributos e escolhas)</label>
        <input id="ai-focus" className="input" value={focus} onChange={(e) => setFocus(e.target.value)} placeholder="Ex.: uma habilidade de combate com três espadas" />
        <button type="button" className="btn-secondary" disabled={!!busy || !status?.available} onClick={() => call("suggest", { focus })}>{busy === "suggest" ? "Pensando…" : "Sugerir habilidades"}</button>
      </div>
      {error && <Notice kind="error">{error}</Notice>}

      {proposal && (
        <div className="space-y-3 rounded-xl border-2 border-sky-300 bg-sky-50 p-3" data-testid="proposal">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-bold">Proposta {proposal.task === "review" ? "de revisão" : proposal.task === "suggest" ? "de habilidades" : "de ficha"}</h3>
            {proposal.simulated && <span className="badge bg-amber-200 text-amber-950">SIMULADO</span>}
            {proposal.cached && <span className="badge bg-stone-200">reaproveitada (sem nova chamada)</span>}
          </div>
          <p className="text-sm">{proposal.summary}</p>
          {proposal.needsClarification && <Notice kind="warn">{proposal.needsClarification}</Notice>}
          {proposal.buildPatch && Object.keys(proposal.buildPatch).length > 0 && (
            <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1 h-5 w-5" checked={applyBuild} onChange={(e) => setApplyBuild(e.target.checked)} />
              <span>Aplicar escolhas sugeridas:<ul className="mt-1 list-disc pl-5 text-xs">{describePatch(proposal.buildPatch).map((l) => <li key={l}>{l}</li>)}</ul></span></label>
          )}
          {proposal.skippedConfirmed && proposal.skippedConfirmed.length > 0 && <p className="text-xs">Mantidos por estarem confirmados: {proposal.skippedConfirmed.join(", ")}</p>}
          {proposal.features.length > 0 && (
            <fieldset className="space-y-2"><legend className="text-sm font-semibold">Habilidades sugeridas</legend>
              {proposal.features.map((f) => (
                <label key={f.id} className="block rounded border border-sky-200 bg-superficie p-2 text-sm">
                  {proposal.task !== "review" && <input type="checkbox" className="mr-2 h-5 w-5 align-middle" checked={accept.includes(f.id)} onChange={(e) => setAccept(e.target.checked ? [...accept, f.id] : accept.filter((x) => x !== f.id))} />}
                  <strong>{f.name}</strong> {f.homebrew && <span className="badge bg-purple-100 text-purple-900">Homebrew</span>}
                  <span className="block text-stone-700">{f.text}</span>
                  {f.homebrew && <span className="block text-xs text-purple-900">Custo: {f.cost ?? "—"} · Duração: {f.duration ?? "—"} · Limites: {f.limits ?? "—"} · Recuperação: {f.recovery ?? "—"}</span>}
                  {f.citation && <span className="block text-xs">Fonte: {f.citation.bookTitle}, pág. do arquivo {f.citation.pageIndex}{f.citation.printedLabel ? ` (impressa ${f.citation.printedLabel})` : ""}</span>}
                  {f.warning && <span className="block text-xs text-amber-900">{f.warning}</span>}
                </label>
              ))}
            </fieldset>
          )}
          {proposal.problems && proposal.problems.length > 0 && <ul className="list-disc pl-5 text-sm text-amber-900">{proposal.problems.map((p, i) => <li key={i}>{p}</li>)}</ul>}
          {proposal.adaptation.length > 0 && (
            <div className="text-sm"><p className="font-semibold">Como a referência virou ficha</p>
              <ul className="list-disc pl-5">{proposal.adaptation.map((a, i) => <li key={i}><strong>{a.trait}</strong> → {a.result} <span className="text-xs">({a.kind === "mecanica" ? "mecânica" : "só narrativa"}{a.homebrew ? ", homebrew" : ""})</span></li>)}</ul></div>
          )}
          {proposal.conflicts.length > 0 && <Notice kind="warn">Conflito entre livros: {proposal.conflicts.map((c) => `${c.topic} (${c.books.map((b) => b.title).join(" × ")})`).join("; ")}. Escolha a regra adotada em “Fontes”.</Notice>}
          {proposal.validation && (proposal.validation.errors.length > 0 || proposal.validation.warnings.length > 0) && (
            <div className="text-xs"><p className="font-semibold">Validação no servidor:</p><ul className="list-disc pl-5">{[...proposal.validation.errors, ...proposal.validation.warnings].map((x, i) => <li key={i}>{x}</li>)}</ul></div>
          )}
          {proposal.sources.length > 0 && <p className="text-xs">Trechos consultados: {proposal.sources.map((s) => `${s.bookTitle} p.${s.pageIndex}`).join(", ")}</p>}
          <div className="flex gap-2">
            <button type="button" className="btn-primary" onClick={apply}>Aplicar selecionado</button>
            <button type="button" className="btn-ghost" onClick={() => setProposal(null)}>Descartar</button>
          </div>
        </div>
      )}
    </div>
  );
}
