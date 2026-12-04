/** Aplicação de propostas da IA ao documento (usada no cliente após confirmação e validada no servidor). */
import type { Feature, SheetDoc } from "@/rules/doc";
import { uid } from "@/rules/doc";

export type ProposalFeature = Feature & { warning?: string };
export type Proposal = {
  task: "generate" | "suggest" | "review";
  simulated: boolean;
  cached: boolean;
  summary: string;
  needsClarification?: string | null;
  name?: string | null;
  concept?: string | null;
  appearance?: string | null;
  isRealPerson?: boolean;
  buildPatch?: Record<string, unknown>;
  skippedConfirmed?: string[];
  features: ProposalFeature[];
  replaceFeatureId?: string;
  problems?: string[];
  adaptation: { trait: string; result: string; kind: "mecanica" | "narrativa"; homebrew: boolean }[];
  conflicts: { topic: string; books: { id: string; title: string; pageIndex: number; printedLabel: string | null }[] }[];
  sources: { id: string; bookTitle: string; pageIndex: number; printedLabel: string | null }[];
  validation?: { errors: string[]; warnings: string[]; pending: string[] };
};

/** Converte o "build" da IA no formato do documento, sem tocar campos confirmados. */
export function aiBuildToPatch(kind: SheetDoc["kind"], build: Record<string, unknown>, confirmed: string[]): { patch: Record<string, unknown>; skipped: string[] } {
  const patch: Record<string, unknown> = {};
  const skipped: string[] = [];
  const set = (k: string, v: unknown) => {
    if (v === null || v === undefined) return;
    if (confirmed.includes(`build.${k}`)) { skipped.push(k); return; }
    patch[k] = v;
  };
  for (const [k, v] of Object.entries(build)) {
    if (kind === "dnd_pc" && k === "originBonuses" && v) {
      set(k, Object.fromEntries(Object.entries(v as Record<string, number | null>).filter(([, x]) => x !== null && x !== 0)));
    } else if (kind === "op_agent" && (k === "lutaOuPontaria" || k === "fortOuRefl")) {
      if (v) {
        const cur = (patch.classChoices as Record<string, string>) ?? {};
        if (!confirmed.includes("build.classChoices")) patch.classChoices = { lutaOuPontaria: "", fortOuRefl: "", ...cur, [k]: v };
      }
    } else if (kind === "op_agent" && k === "attacks" && Array.isArray(v)) {
      set(k, v.map((a) => ({ notes: "", ...(a as object) })));
    } else if (kind === "op_threat" && k === "presenceEnabled") {
      if (v !== null) set("presence", { enabled: !!v });
    } else set(k, v);
  }
  return { patch, skipped };
}

export function applyProposal(doc: SheetDoc, p: Proposal, opts: { acceptFeatureIds?: string[]; applyBuild?: boolean; applyTexts?: boolean } = {}): SheetDoc {
  const next = structuredClone(doc) as SheetDoc;
  const accept = (f: ProposalFeature) => !opts.acceptFeatureIds || opts.acceptFeatureIds.includes(f.id);
  if (p.task === "generate") {
    if (opts.applyTexts !== false) {
      if (p.name && !next.confirmed.includes("name")) next.name = p.name;
      if (p.concept && !next.confirmed.includes("concept")) next.concept = p.concept;
      if (p.appearance && !next.confirmed.includes("appearance")) next.appearance = p.appearance;
    }
    if (opts.applyBuild !== false && p.buildPatch) {
      (next as { build: Record<string, unknown> }).build = { ...(next.build as Record<string, unknown>), ...p.buildPatch };
    }
  }
  if (p.task === "review" && p.replaceFeatureId) {
    const f = p.features[0];
    next.features = next.features.map((x) => (x.id === p.replaceFeatureId ? { ...f, id: x.id, locked: x.locked } : x));
  } else {
    for (const f of p.features.filter(accept)) {
      const { warning: _w, ...clean } = f;
      next.features.push({ ...clean, id: uid("f") });
    }
  }
  if (p.adaptation.length) {
    next.adaptation = {
      reference: next.adaptation?.reference ?? "",
      isRealPerson: p.isRealPerson ?? next.adaptation?.isRealPerson ?? false,
      notes: [...(next.adaptation?.notes ?? []), ...p.adaptation],
    };
  }
  return next;
}
