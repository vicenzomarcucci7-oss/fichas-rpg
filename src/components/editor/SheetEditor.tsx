"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { apiFetch } from "@/lib/fetcher";
import { computeSheet } from "@/rules";
import { emptyComputed, type Computed } from "@/rules/computed";
import { RULE_VERSIONS, SHEET_KINDS, type SheetDoc, type Sources } from "@/rules/doc";
import type { Proposal } from "@/lib/ai/apply";
import { Notice, SystemBadge } from "../ui";
import { IconCheck, IconEye, IconFile } from "../icons";
import { DND_PC_STEPS, DndPcStep } from "./DndPcSteps";
import { DND_MONSTER_STEPS, DndMonsterStep, OP_AGENT_STEPS, OpAgentStep, OP_THREAT_STEPS, OpThreatStep } from "./OtherSteps";
import { FeaturesEditor } from "./FeaturesEditor";
import { AiPanel } from "./AiPanel";
import { SourcesPanel } from "./SourcesPanel";
import { DicePanel } from "./DicePanel";
import { Preview } from "./Preview";
import { Txt, type Upd } from "./common";

export type EditorInit = { id: string; status: string; doc: SheetDoc; sources: Sources; originSheetId: string | null; updatedAt: string };

const STEPS = { dnd_pc: DND_PC_STEPS, dnd_monster: DND_MONSTER_STEPS, op_agent: OP_AGENT_STEPS, op_threat: OP_THREAT_STEPS } as const;
const EXTRA = [{ id: "dados", label: "Rolar dados" }, { id: "habilidades", label: "Habilidades e textos" }, { id: "ia", label: "Sugestões da IA" }, { id: "fontes", label: "Fontes e modelo" }, { id: "revisao", label: "Revisão e exportação" }];

function safeCompute(doc: SheetDoc): Computed {
  try { return computeSheet(doc); } catch (e) { const c = emptyComputed(doc.kind); c.issues.push({ level: "erro", message: `Falha no cálculo: ${(e as Error).message}` }); return c; }
}

export function SheetEditor({ init }: { init: EditorInit }) {
  const router = useRouter();
  const sp = useSearchParams();
  const [doc, setDocState] = useState<SheetDoc>(init.doc);
  const [sources, setSources] = useState<Sources>(init.sources);
  const [status, setStatus] = useState(init.status);
  const steps = useMemo(() => {
    const base = STEPS[doc.kind] as readonly { id: string; label: string }[];
    const hasActions = base.some((s) => s.id === "acoes");
    return [...base.filter((s) => s.id !== "habilidades"), ...EXTRA.filter((e) => !(hasActions && e.id === "habilidades"))];
  }, [doc.kind]);
  const [step, setStep] = useState(steps[0].id);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState<{ kind: "ok" | "error" | "info" | "warn"; text: string } | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const [invalidated, setInvalidated] = useState<string[]>([]);
  const [proposal, setProposal] = useState<Proposal | null>(null);
  const [aiBusy, setAiBusy] = useState<string | null>(null);
  const [autoIdea, setAutoIdea] = useState<string | null>(sp.get("gerar") === "1" ? init.doc.concept || init.doc.adaptation?.reference || init.doc.name || null : null);
  const c = useMemo(() => safeCompute(doc), [doc]);
  const prevIssues = useRef<Set<string>>(new Set(c.issues.map((i) => i.message)));
  const docRef = useRef(doc);
  docRef.current = doc;

  useEffect(() => { if (autoIdea) setStep("ia"); }, [autoIdea]);

  const setDoc = useCallback((next: SheetDoc) => {
    const nc = safeCompute(next);
    const fresh = nc.issues.filter((i) => !prevIssues.current.has(i.message)).map((i) => i.message);
    prevIssues.current = new Set(nc.issues.map((i) => i.message));
    setInvalidated(fresh);
    setDocState(next);
    setDirty(true);
  }, []);
  const upd: Upd = useCallback((fn) => {
    const next = structuredClone(docRef.current) as SheetDoc;
    fn(next);
    setDoc(next);
  }, [setDoc]);

  const save = useCallback(async (opts: { status?: "completa" | "rascunho"; quiet?: boolean } = {}) => {
    setSaving(true);
    try {
      const r = await apiFetch<{ status: string; updatedAt: string }>(`/api/sheets/${init.id}`, { method: "PUT", json: { doc: docRef.current, ...(opts.status ? { status: opts.status } : {}) } });
      setStatus(r.status);
      setDirty(false);
      if (!opts.quiet) setSaveMsg({ kind: "ok", text: opts.status === "completa" ? "Ficha marcada como completa." : "Rascunho salvo." });
      return true;
    } catch (e) {
      setSaveMsg({ kind: "error", text: (e as Error).message });
      return false;
    } finally { setSaving(false); }
  }, [init.id]);

  // salvamento automático do rascunho
  useEffect(() => {
    if (!dirty) return;
    const t = setTimeout(() => { save({ quiet: true }); }, 1500);
    return () => clearTimeout(t);
  }, [doc, dirty, save]);
  useEffect(() => {
    const h = (e: BeforeUnloadEvent) => { if (dirty) e.preventDefault(); };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [dirty]);

  async function reviewFeature(id: string) {
    setAiBusy("review:" + id);
    try {
      const r = await apiFetch<{ proposal: Proposal }>("/api/ai/review", { method: "POST", json: { sheetId: init.id, doc, featureId: id } });
      setProposal(r.proposal);
      setStep("ia");
    } catch (e) { setSaveMsg({ kind: "error", text: (e as Error).message + " Seus dados continuam aqui." }); }
    finally { setAiBusy(null); }
  }

  async function exportAs(kind: "cor" | "eco" | "json") {
    if (dirty && !(await save({ quiet: true }))) return;
    if (kind === "json") { location.href = `/api/sheets/${init.id}/export?format=json`; return; }
    try {
      const info = await apiFetch<{ template: string; overflow: string[]; unmapped: string[]; fallback?: string }>(`/api/sheets/${init.id}/export?format=pdf&mode=${kind}&report=1`);
      const parts = [`PDF gerado com: ${info.template}.`];
      if (info.fallback) parts.push(info.fallback);
      if (info.overflow.length) parts.push(`Textos longos continuam na página complementar: ${info.overflow.join(", ")}.`);
      if (info.unmapped.length) parts.push(`Campos sem posição no modelo (vão para a página complementar): ${info.unmapped.length}.`);
      setSaveMsg({ kind: info.fallback ? "warn" : "info", text: parts.join(" ") });
      window.open(`/api/sheets/${init.id}/export?format=pdf&mode=${kind}`, "_blank");
    } catch (e) { setSaveMsg({ kind: "error", text: (e as Error).message }); }
  }

  const op = doc.system === "op";
  const stepIdx = steps.findIndex((s) => s.id === step);
  const pendingSteps = new Set(c.pending.map((p) => p.step));

  function stepBody() {
    switch (step) {
      case "acoes":
      case "habilidades":
        return <div className="space-y-4">
          <Txt long label="Aparência" value={doc.appearance} onChange={(x) => upd((d) => { d.appearance = x; })} />
          <FeaturesEditor doc={doc} upd={upd} onReview={reviewFeature} reviewing={aiBusy?.startsWith("review:") ? aiBusy.slice(7) : null} />
          <Txt long label="Anotações" value={doc.notes} onChange={(x) => upd((d) => { d.notes = x; })} />
          {doc.adaptation && (
            <div className="rounded-lg border border-stone-200 p-3 text-sm">
              <p className="font-semibold">Como a referência virou ficha{doc.adaptation.reference ? `: ${doc.adaptation.reference}` : ""}</p>
              {doc.adaptation.isRealPerson && <p className="text-xs">Representação fictícia de pessoa real.</p>}
              {doc.adaptation.notes.length === 0 ? <p className="text-xs text-stone-600">Sem mapeamentos registrados.</p> : <ul className="list-disc pl-5">{doc.adaptation.notes.map((n, i) => <li key={i}><strong>{n.trait}</strong> → {n.result} ({n.kind === "mecanica" ? "mecânica" : "só narrativa"}{n.homebrew ? ", homebrew" : ""})</li>)}</ul>}
            </div>
          )}
        </div>;
      case "dados":
        return <DicePanel doc={doc} upd={upd} c={c} />;
      case "ia":
        return <AiPanel sheetId={init.id} doc={doc} setDoc={setDoc} autoIdea={autoIdea} onAutoDone={() => { setAutoIdea(null); router.replace(`/fichas/${init.id}`); }} proposal={proposal} setProposal={setProposal} busy={aiBusy} setBusy={setAiBusy} />;
      case "fontes":
        return <SourcesPanel sheetId={init.id} doc={doc} upd={upd} sources={sources} onSources={setSources} />;
      case "revisao":
        return <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn-primary" onClick={() => exportAs("cor")}><IconFile className="h-4 w-4" /> PDF no modelo da ficha</button>
            <button type="button" className="btn-secondary" onClick={() => exportAs("eco")}>PDF econômico (P&amp;B)</button>
            <button type="button" className="btn-secondary" onClick={() => exportAs("json")}>Exportar JSON</button>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn-secondary" disabled={c.pending.length > 0 || c.issues.some((i) => i.level === "erro")} onClick={() => save({ status: "completa" })}><IconCheck className="h-4 w-4" /> Marcar como completa</button>
            {status === "completa" && <button type="button" className="btn-ghost" onClick={() => save({ status: "rascunho" })}>Voltar a rascunho</button>}
          </div>
          {(c.pending.length > 0 || c.issues.some((i) => i.level === "erro")) && <p className="text-sm text-stone-700">Para marcar como completa, resolva as pendências listadas na prévia. O rascunho pode ser exportado a qualquer momento.</p>}
          <dl className="text-sm"><dt className="font-semibold">Fontes registradas</dt>
            <dd>Modelo: {sources.template?.name} (rev. {sources.template?.revision}) · Livros: {sources.books.map((b) => `${b.title} rev. ${b.revision}`).join(", ") || "nenhum"} · Base: {sources.rulesBase}</dd></dl>
        </div>;
      default:
        switch (doc.kind) {
          case "dnd_pc": return <DndPcStep step={step} doc={doc} upd={upd} />;
          case "dnd_monster": return <DndMonsterStep step={step} doc={doc} upd={upd} />;
          case "op_agent": return <OpAgentStep step={step} doc={doc} upd={upd} />;
          case "op_threat": return <OpThreatStep step={step} doc={doc} upd={upd} />;
        }
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-4" data-system={doc.system}>
      <header className={`mb-4 flex flex-wrap items-center gap-3 rounded-xl px-4 py-3 border-b-2 border-cobre-500 border border-stone-200 bg-superficie text-papel-100`}>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2"><SystemBadge system={doc.system} /><span className="text-xs opacity-80">{SHEET_KINDS[doc.kind].label} · {RULE_VERSIONS[doc.version].label}</span></div>
          <h1 className="truncate font-[family-name:var(--font-display)] text-2xl font-bold">{doc.name || "Sem nome"}</h1>
          <p className="text-xs opacity-80" aria-live="polite">{status === "completa" ? "Completa" : "Rascunho"} · {saving ? "salvando…" : dirty ? "alterações não salvas" : "salvo"}</p>
        </div>
        <nav className="flex flex-wrap gap-2" aria-label="Ações da ficha">
          <button type="button" className="btn-secondary btn-sm" onClick={() => save()} disabled={saving}>Salvar rascunho</button>
          <button type="button" className="btn-secondary btn-sm" onClick={() => { setStep("dados"); setShowPreview(false); }}>Rolar dados</button>
          <Link className="btn-secondary btn-sm" href={`/fichas/${init.id}/sessao`}>Modo de sessão</Link>
          <Link className="btn-secondary btn-sm" href={`/fichas/${init.id}/recriar`}>Recriar em outro sistema</Link>
        </nav>
      </header>
      {init.originSheetId && <p className="mb-2 text-xs text-stone-600">Recriada a partir de <Link className="underline" href={`/fichas/${init.originSheetId}`}>outra ficha</Link> (cópia independente).</p>}
      {saveMsg && <div className="mb-3"><Notice kind={saveMsg.kind}>{saveMsg.text}</Notice></div>}
      {invalidated.length > 0 && <div className="mb-3"><Notice kind="warn"><strong>A última mudança afetou escolhas dependentes:</strong> {invalidated.join(" ")}</Notice></div>}

      <div className="mb-3 lg:hidden">
        <button type="button" className="btn-secondary w-full" aria-expanded={showPreview} aria-controls="preview-pane" onClick={() => setShowPreview((v) => !v)}>
          <IconEye className="h-4 w-4" /> {showPreview ? "Voltar ao formulário" : `Ver prévia${c.pending.length ? ` (${c.pending.length} pendência${c.pending.length > 1 ? "s" : ""})` : ""}`}
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[200px_minmax(0,1fr)_minmax(0,1fr)]">
        <nav aria-label="Etapas" className={`${showPreview ? "hidden" : ""} min-w-0 lg:block`}>
          <ol className="flex gap-1 overflow-x-auto pb-2 lg:flex-col lg:overflow-visible">
            {steps.map((s, i) => (
              <li key={s.id} className="shrink-0">
                <button type="button" onClick={() => setStep(s.id)} aria-current={step === s.id ? "step" : undefined}
                  className={`flex min-h-11 w-max items-center gap-2 whitespace-nowrap rounded-lg px-3 text-left text-sm lg:w-full lg:whitespace-normal ${step === s.id ? "bg-sangue-700 text-white" : "bg-superficie hover:bg-marfim-100"}`}>
                  <span className={`tabular-nums ${step === s.id ? "" : "text-stone-500"}`}>{i + 1}.</span> {s.label}
                  {pendingSteps.has(s.id) && <span className="ml-auto h-2 w-2 rounded-full bg-amber-500" aria-label="tem pendência" />}
                </button>
              </li>
            ))}
          </ol>
        </nav>
        <main className={`${showPreview ? "hidden" : ""} card min-w-0 lg:block`} aria-labelledby="step-title">
          <h2 id="step-title" className="h2 mb-3">{steps[stepIdx]?.label}</h2>
          {stepBody()}
          <div className="mt-6 flex justify-between border-t border-stone-200 pt-3">
            <button type="button" className="btn-ghost" disabled={stepIdx <= 0} onClick={() => setStep(steps[stepIdx - 1].id)}>← Voltar</button>
            <button type="button" className="btn-secondary" disabled={stepIdx >= steps.length - 1} onClick={() => setStep(steps[stepIdx + 1].id)}>Avançar →</button>
          </div>
        </main>
        <aside id="preview-pane" className={`${showPreview ? "" : "hidden"} min-w-0 lg:block`}>
          <div className="lg:sticky lg:top-4"><Preview doc={doc} c={c} upd={upd} onGoStep={(s) => { setStep(steps.some((x) => x.id === s) ? s : steps[0].id); setShowPreview(false); }} /></div>
        </aside>
      </div>
    </div>
  );
}
