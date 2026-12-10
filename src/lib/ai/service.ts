/**
 * Serviço de IA (somente servidor). A IA interpreta referências, sugere construções e redige textos;
 * cálculos, validação, citações e salvamento são feitos por código.
 * Controle de consumo: só roda por ação explícita do usuário, limite diário, cache por pedido idêntico,
 * envio apenas de trechos relevantes dos livros selecionados.
 */
import Anthropic from "@anthropic-ai/sdk";
import { createHash } from "node:crypto";
import type { z } from "zod";
import { prisma } from "@/lib/db";
import { HttpError } from "@/lib/http";
import { searchSources, type SourceHit } from "@/lib/search";
import { computeSheet } from "@/rules";
import { RULE_VERSIONS, SHEET_KINDS, uid, type Feature, type SheetDoc, type Sources } from "@/rules/doc";
import { BACKGROUNDS, CLASSES, SPECIES, SKILLS, WEAPONS, ARMORS } from "@/rules/dnd/data";
import { OP_CLASSES, OP_ORIGINS, OP_SKILLS } from "@/rules/op/data";
import { CR_LIST } from "@/rules/dnd/data";
import { generateSchema, ReviewSchema, SuggestSchema, toStrictJsonSchema, type AiFeature } from "./schemas";
import { demoGenerate, demoReview, demoSuggest } from "./demo";
import { effectiveAi } from "@/lib/settings";
import { aiBuildToPatch, applyProposal, type Proposal, type ProposalFeature } from "./apply";
import type { ParsedRequest } from "@/lib/parse-request";

export function aiStatus() {
  const prov = (process.env.AI_PROVIDER || "").toLowerCase();
  const { apiKey, model } = effectiveAi();
  const hasKey = !!apiKey;
  if (prov === "off") return { available: false, provider: null, simulated: false, model, reason: "IA desativada pela configuração (AI_PROVIDER=off)." };
  if (prov === "demo") return { available: true, provider: "demo" as const, simulated: true, model: "demo", reason: "Provedor de demonstração: respostas SIMULADAS, sem IA real." };
  if (hasKey) return { available: true, provider: "anthropic" as const, simulated: false, model, reason: "" };
  return { available: false, provider: null, simulated: false, model, reason: "IA indisponível: nenhuma chave configurada. Cadastre uma em Configurações; o construtor manual continua funcionando." };
}

const DAILY_LIMIT = () => Number(process.env.AI_DAILY_LIMIT || 40);

async function checkQuota(userId: string) {
  const since = new Date(Date.now() - 86400_000);
  const n = await prisma.aiUsage.count({ where: { userId, createdAt: { gte: since }, status: { in: ["ok", "erro"] } } });
  if (n >= DAILY_LIMIT()) throw new HttpError(429, `Limite diário de ${DAILY_LIMIT()} chamadas de IA atingido. O construtor manual continua disponível.`);
}

function hashKey(v: unknown) {
  return createHash("sha256").update(JSON.stringify(v)).digest("hex");
}

const SYSTEM_PROMPT = `Você é um assistente de criação de fichas de RPG (Dungeons & Dragons 5e e Ordem Paranormal RPG) em português do Brasil.
Regras obrigatórias:
- Responda somente com o JSON pedido.
- Use apenas os identificadores (ids) listados no catálogo para classes, espécies, origens, perícias, armas e armaduras.
- Não calcule valores derivados (PV, CA, Defesa, bônus): o sistema calcula por código.
- Nunca invente livros, páginas ou citações. Para citar, use apenas os ids de trechos fornecidos (ex.: "S1"). Se nenhum trecho sustentar uma habilidade, deixe sourceIds vazio.
- Uma habilidade que não existe nas regras fornecidas deve ter homebrew=true e informar custo, duração, limites e recuperação quando aplicável. Ataques extras, dano extra ou ações adicionais sem regra verificável são homebrew.
- No modo "Somente regras dos livros", prefira opções das regras; só proponha homebrew se for essencial para a referência, marcando homebrew=true.
- Para pessoas reais, produza uma representação fictícia e respeitosa para RPG e marque isRealPerson=true.
- Se a referência for ambígua, preencha needsClarification com uma pergunta curta e deixe o resto mínimo.
- Em "adaptation", relacione cada traço pedido a uma escolha mecânica ou narrativa (ex.: carregar três espadas pode ser apenas visual).
- Respeite os campos confirmados pelo usuário: não os altere (retorne null neles).`;

function catalog(doc: SheetDoc): string {
  const v = doc.version;
  if (doc.kind === "dnd_pc")
    return [
      `Espécies/raças: ${SPECIES.filter((s) => s.versions.includes(v)).map((s) => `${s.id} (${s.name})`).join(", ")}`,
      `Classes: ${CLASSES.map((c) => `${c.id} (${c.name}; subclasses SRD: ${c.subclasses.join("/")})`).join("; ")}`,
      `Antecedentes: ${BACKGROUNDS.map((b) => b.id).join(", ")}`,
      `Perícias: ${SKILLS.map((s) => s.key).join(", ")}`,
      `Armas: ${WEAPONS.map((w) => w.id).join(", ")}`,
      `Armaduras: ${ARMORS.map((a) => a.id).join(", ")}`,
      "Atributos base: use o conjunto padrão (15,14,13,12,10,8). originBonuses: +2/+1 em atributos permitidos pelo antecedente.",
    ].join("\n");
  if (doc.kind === "op_agent")
    return [
      `Classes: ${OP_CLASSES.map((c) => `${c.id} (trilhas: ${c.trilhas.join(", ")})`).join("; ")}`,
      `Origens: ${OP_ORIGINS.map((o) => o.id).join(", ")}`,
      `Perícias: ${OP_SKILLS.map((s) => s.key).join(", ")}`,
      "Atributos de criação: cada um começa em 1, 4 pontos para distribuir, máximo 3, um pode ir a 0 para ganhar +1 ponto. NEX válidos: 5,10,...,95,99. Trilha só a partir de NEX 10.",
    ].join("\n");
  if (doc.kind === "dnd_monster") return `NDs válidos: ${CR_LIST.join(", ")}. Categorias de habilidades: traco, acao, acao_bonus, reacao, acao_lendaria.`;
  return "Elementos: sangue, morte, conhecimento, energia, medo. threatType: criatura ou humano (humanos não têm elemento nem presença perturbadora).";
}

function confirmedSummary(doc: SheetDoc): string {
  if (!doc.confirmed.length) return "Nenhum.";
  const b = doc.build as Record<string, unknown>;
  return doc.confirmed
    .map((k) => {
      const val = k.startsWith("build.") ? b[k.slice(6)] : (doc as Record<string, unknown>)[k];
      return `${k} = ${JSON.stringify(val)}`;
    })
    .join("\n");
}

async function retrieve(userId: string, doc: SheetDoc, sources: Sources, query: string, k = 6) {
  const bookIds = sources.books.map((b) => b.id);
  if (!bookIds.length) return [] as (SourceHit & { label: string })[];
  const hits = await searchSources({ userId, system: doc.system, version: doc.version, bookIds, query, limit: k });
  return hits.map((h, i) => ({ ...h, label: `S${i + 1}` }));
}

function sourcesBlock(hits: (SourceHit & { label: string })[]) {
  if (!hits.length) return "Nenhum trecho de livro disponível para este pedido (sem livros habilitados ou sem resultados).";
  return hits
    .map((h) => `[${h.label}] ${h.bookTitle} – página do arquivo ${h.pageIndex}${h.printedLabel ? ` (impressa ${h.printedLabel})` : ""}:\n${h.content.slice(0, 1200)}`)
    .join("\n\n");
}

async function callModel<T>(opts: { userId: string; task: string; schema: z.ZodType<T>; user: string; cacheInput: unknown; demo: () => T }): Promise<{ data: T; cached: boolean; simulated: boolean }> {
  const st = aiStatus();
  if (!st.available) throw new HttpError(503, st.reason);
  const cacheKey = hashKey({ t: opts.task, i: opts.cacheInput, p: st.provider, m: st.model });
  const prev = await prisma.aiUsage.findFirst({ where: { userId: opts.userId, cacheKey, status: "ok", createdAt: { gte: new Date(Date.now() - 7 * 86400_000) } }, orderBy: { createdAt: "desc" } });
  if (prev?.response) {
    const parsed = opts.schema.safeParse(prev.response);
    if (parsed.success) {
      await prisma.aiUsage.create({ data: { userId: opts.userId, task: opts.task, provider: st.provider!, model: st.model, status: "cache", cacheKey } });
      return { data: parsed.data, cached: true, simulated: st.simulated };
    }
  }
  await checkQuota(opts.userId);
  if (st.provider === "demo") {
    const data = opts.schema.parse(opts.demo());
    await prisma.aiUsage.create({ data: { userId: opts.userId, task: opts.task, provider: "demo", model: "demo", status: "ok", cacheKey, response: data as object } });
    return { data, cached: false, simulated: true };
  }
  const client = new Anthropic({ apiKey: effectiveAi().apiKey });
  const jsonSchema = toStrictJsonSchema(opts.schema as unknown as z.ZodTypeAny);
  const run = async (withFormat: boolean, repair?: string) => {
    const content = repair ? `${opts.user}\n\nSua resposta anterior não passou na validação: ${repair}\nResponda novamente somente com JSON válido.` : opts.user;
    return client.beta.messages.create({
      model: st.model,
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      thinking: { type: "adaptive" },
      output_config: withFormat ? { effort: "medium", format: { type: "json_schema", schema: jsonSchema } } : { effort: "medium" },
      system: SYSTEM_PROMPT + (withFormat ? "" : `\nResponda com um único objeto JSON que siga este JSON Schema:\n${JSON.stringify(jsonSchema)}`),
      messages: [{ role: "user", content }],
    } as Parameters<typeof client.beta.messages.create>[0]) as Promise<Anthropic.Beta.Messages.BetaMessage>;
  };
  let msg: Anthropic.Beta.Messages.BetaMessage;
  try {
    try {
      msg = await run(true);
    } catch (e) {
      // esquema não aceito pelo modelo/conta: tenta sem formato estruturado, validando com Zod
      if (e instanceof Anthropic.BadRequestError && /output_config|schema|format/i.test(e.message)) msg = await run(false);
      else throw e;
    }
    if (msg.stop_reason === "refusal") throw new HttpError(422, "A IA recusou este pedido. Reformule a descrição ou continue manualmente.");
    const text = msg.content.map((b) => (b.type === "text" ? b.text : "")).join("");
    const json = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));
    let parsed = opts.schema.safeParse(json);
    if (!parsed.success) {
      msg = await run(false, parsed.error.issues.slice(0, 5).map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
      const t2 = msg.content.map((b) => (b.type === "text" ? b.text : "")).join("");
      parsed = opts.schema.safeParse(JSON.parse(t2.slice(t2.indexOf("{"), t2.lastIndexOf("}") + 1)));
      if (!parsed.success) throw new HttpError(502, "A resposta da IA não passou na validação. Tente novamente ou continue manualmente.");
    }
    await prisma.aiUsage.create({ data: { userId: opts.userId, task: opts.task, provider: "anthropic", model: st.model, status: "ok", cacheKey, inputTok: msg.usage?.input_tokens ?? 0, outputTok: msg.usage?.output_tokens ?? 0, response: parsed.data as object } });
    return { data: parsed.data, cached: false, simulated: false };
  } catch (e) {
    await prisma.aiUsage.create({ data: { userId: opts.userId, task: opts.task, provider: "anthropic", model: st.model, status: "erro", cacheKey } });
    if (e instanceof HttpError) throw e;
    if (e instanceof Anthropic.AuthenticationError) throw new HttpError(503, "IA indisponível: chave inválida. Seus dados foram preservados; continue manualmente.");
    if (e instanceof Anthropic.RateLimitError) throw new HttpError(503, "IA temporariamente sobrecarregada. Seus dados foram preservados; tente mais tarde.");
    if (e instanceof Anthropic.APIConnectionError) throw new HttpError(503, "Serviço de IA inacessível. Seus dados foram preservados; continue manualmente.");
    if (e instanceof Anthropic.APIError) throw new HttpError(503, `Serviço de IA indisponível (${e.status}). Seus dados foram preservados.`);
    if (e instanceof SyntaxError) throw new HttpError(502, "A IA devolveu uma resposta ilegível. Tente novamente.");
    throw e;
  }
}

const RULE_NAMES = new Set<string>([
  ...CLASSES.flatMap((c) => c.features.map((f) => f.name.toLowerCase())),
  ...SPECIES.flatMap((s) => s.traits.map((t) => t.name.toLowerCase())),
]);

/** Converte habilidades da IA: cita apenas trechos realmente enviados; sem fonte = homebrew. */
function mapFeatures(fs: AiFeature[], hits: (SourceHit & { label: string })[], doc: SheetDoc): ProposalFeature[] {
  const byLabel = new Map(hits.map((h) => [h.label, h]));
  return fs.map((f) => {
    const valid = f.sourceIds.map((s) => byLabel.get(s)).filter(Boolean) as (SourceHit & { label: string })[];
    const invalid = f.sourceIds.filter((s) => !byLabel.has(s));
    const h = valid[0];
    const known = RULE_NAMES.has(f.name.toLowerCase().replace(/^estilo de luta: .*/, "estilo de luta"));
    let homebrew = f.homebrew;
    const warnings: string[] = [];
    if (!homebrew && !h && !known && !/^estilo de luta/i.test(f.name)) {
      homebrew = true;
      warnings.push("Sem fonte verificável nos livros selecionados: tratada como homebrew.");
    }
    if (invalid.length) warnings.push(`Referências descartadas por não existirem nos trechos enviados: ${invalid.join(", ")}.`);
    if (homebrew && doc.aiRulesMode === "livros") warnings.push("Mesa em 'Somente regras dos livros': precisa de aprovação como regra da casa.");
    return {
      id: uid("ia"),
      name: f.name,
      text: f.text,
      category: f.category,
      origin: homebrew ? "homebrew" : h ? "livro" : "ia",
      homebrew,
      approvedAsHouseRule: false,
      cost: f.cost ?? undefined,
      duration: f.duration ?? undefined,
      limits: f.limits ?? undefined,
      recovery: f.recovery ?? undefined,
      citation: h ? { bookId: h.bookId, bookTitle: h.bookTitle, pageIndex: h.pageIndex, printedLabel: h.printedLabel, chunkId: h.chunkId } : undefined,
      locked: false,
      warning: warnings.join(" ") || undefined,
    } satisfies ProposalFeature;
  });
}

function validationOf(doc: SheetDoc) {
  const c = computeSheet(doc);
  return {
    errors: c.issues.filter((i) => i.level === "erro").map((i) => i.message),
    warnings: c.issues.filter((i) => i.level === "aviso").map((i) => i.message),
    pending: c.pending.map((p) => `${p.label}: ${p.message}`),
  };
}

function srcList(hits: (SourceHit & { label: string })[]) {
  return hits.map((h) => ({ id: h.label, bookTitle: h.bookTitle, pageIndex: h.pageIndex, printedLabel: h.printedLabel }));
}

export async function aiGenerate(userId: string, doc: SheetDoc, sources: Sources, idea: string, parsed: ParsedRequest | null): Promise<Proposal> {
  const query = [idea, parsed?.reference, doc.kind === "dnd_pc" ? "classe habilidade pontos de vida" : doc.kind === "op_agent" ? "classe origem trilha" : "criatura ameaça ações"].filter(Boolean).join(" ");
  const hits = await retrieve(userId, doc, sources, query);
  const params = { level: parsed?.level ?? (doc.kind === "dnd_pc" ? doc.build.level : null), nex: parsed?.nex ?? (doc.kind === "op_agent" ? doc.build.nex : null), vd: parsed?.vd ?? (doc.kind === "op_threat" ? doc.build.vd : null), cr: parsed?.cr ?? null };
  const user = [
    `Tarefa: propor uma ficha do tipo "${SHEET_KINDS[doc.kind].label}" nas regras "${RULE_VERSIONS[doc.version].label}".`,
    `Pedido do usuário: ${idea}`,
    parsed?.reference ? `Referência: ${parsed.reference}` : "",
    `Parâmetros informados: ${JSON.stringify(params)}`,
    `Modo de regras da mesa: ${doc.aiRulesMode === "livros" ? "Somente regras dos livros" : "Permitir regras da casa"}`,
    `Campos confirmados pelo usuário (não alterar):\n${confirmedSummary(doc)}`,
    `Catálogo de ids:\n${catalog(doc)}`,
    `Trechos dos livros selecionados:\n${sourcesBlock(hits)}`,
  ].filter(Boolean).join("\n\n");
  const schema = generateSchema(doc.kind);
  const { data, cached, simulated } = await callModel({
    userId, task: "generate", schema, user,
    cacheInput: { kind: doc.kind, v: doc.version, idea, params, confirmed: confirmedSummary(doc), mode: doc.aiRulesMode, hits: hits.map((h) => h.chunkId) },
    demo: () => demoGenerate({ kind: doc.kind, request: idea, reference: parsed?.reference ?? null, ...params, element: parsed?.element ?? null, threatType: parsed?.threatType ?? null, sources: hits.map((h) => ({ id: h.label, content: h.content })) }),
  });
  const { patch, skipped } = aiBuildToPatch(doc.kind, data.build as Record<string, unknown>, doc.confirmed);
  // parâmetros explícitos do pedido prevalecem sobre a IA
  if (doc.kind === "dnd_pc" && params.level) patch.level = params.level;
  if (doc.kind === "op_agent" && params.nex) patch.nex = params.nex;
  if (doc.kind === "op_threat" && params.vd) patch.vd = params.vd;
  const features = mapFeatures(data.features, hits, doc);
  const proposal: Proposal = {
    task: "generate", simulated, cached, summary: data.summary, needsClarification: data.needsClarification,
    name: data.name, concept: data.concept, appearance: data.appearance, isRealPerson: data.isRealPerson,
    buildPatch: patch, skippedConfirmed: skipped, features, adaptation: data.adaptation,
    conflicts: data.conflicts.map((c) => ({ topic: c.topic, books: c.sourceIds.map((s) => hits.find((h) => h.label === s)).filter(Boolean).map((h) => ({ id: h!.bookId, title: h!.bookTitle, pageIndex: h!.pageIndex, printedLabel: h!.printedLabel })) })).filter((c) => c.books.length > 1),
    sources: srcList(hits),
  };
  // validação no servidor: aplica num clone e confere pré-requisitos, progressão e limites
  const preview = applyProposal(doc, proposal);
  if (doc.adaptation === undefined && parsed?.reference) preview.adaptation = { reference: parsed.reference, isRealPerson: data.isRealPerson, notes: data.adaptation };
  proposal.validation = validationOf(preview);
  return proposal;
}

export async function aiSuggest(userId: string, doc: SheetDoc, sources: Sources, focus: string): Promise<Proposal> {
  const c = computeSheet(doc);
  const ctx = `${doc.name} ${doc.concept} ${doc.adaptation?.reference ?? ""} ${focus}`;
  const hits = await retrieve(userId, doc, sources, `${focus} ${c.subtitle} habilidade`);
  const user = [
    `Tarefa: sugerir habilidades (somente habilidades; não altere atributos nem escolhas) para "${SHEET_KINDS[doc.kind].label}" nas regras "${RULE_VERSIONS[doc.version].label}".`,
    `Ficha atual: ${c.title} — ${c.subtitle}. Conceito: ${doc.concept || "—"}. Referência: ${doc.adaptation?.reference || "—"}.`,
    `Habilidades já existentes: ${c.features.map((f) => f.name).join(", ") || "nenhuma"}`,
    `Foco pedido: ${focus || "habilidades que combinem com o conceito"}`,
    `Modo de regras da mesa: ${doc.aiRulesMode === "livros" ? "Somente regras dos livros" : "Permitir regras da casa"}`,
    `Trechos dos livros selecionados:\n${sourcesBlock(hits)}`,
  ].join("\n\n");
  const { data, cached, simulated } = await callModel({
    userId, task: "suggest", schema: SuggestSchema, user,
    cacheInput: { kind: doc.kind, v: doc.version, sub: c.subtitle, concept: doc.concept, focus, mode: doc.aiRulesMode, existing: c.features.map((f) => f.name), hits: hits.map((h) => h.chunkId) },
    demo: () => demoSuggest(doc.kind, ctx, hits.map((h) => ({ id: h.label, content: h.content }))),
  });
  const features = mapFeatures(data.features, hits, doc);
  const p: Proposal = { task: "suggest", simulated, cached, summary: data.summary, features, adaptation: data.adaptation, conflicts: [], sources: srcList(hits) };
  p.validation = validationOf(applyProposal(doc, p));
  return p;
}

export async function aiReview(userId: string, doc: SheetDoc, sources: Sources, feature: Feature): Promise<Proposal> {
  const hits = await retrieve(userId, doc, sources, `${feature.name} ${feature.text.slice(0, 200)}`, 4);
  const user = [
    `Tarefa: revisar UMA habilidade de uma ficha de "${SHEET_KINDS[doc.kind].label}" (${RULE_VERSIONS[doc.version].label}). Não reescreva a ficha.`,
    `Habilidade: ${JSON.stringify({ name: feature.name, text: feature.text, category: feature.category, homebrew: feature.homebrew, cost: feature.cost, duration: feature.duration, limits: feature.limits, recovery: feature.recovery })}`,
    "Deixe efeito, custo, duração, limites e recuperação explícitos. Liste problemas de equilíbrio ou de regra em 'problems'.",
    `Trechos relevantes:\n${sourcesBlock(hits)}`,
  ].join("\n\n");
  const { data, cached, simulated } = await callModel({
    userId, task: "review", schema: ReviewSchema, user,
    cacheInput: { v: doc.version, f: { n: feature.name, t: feature.text, c: feature.category, h: feature.homebrew }, hits: hits.map((h) => h.chunkId) },
    demo: () => demoReview(feature),
  });
  const [f] = mapFeatures([data.feature], hits, doc);
  return { task: "review", simulated, cached, summary: data.summary, features: [f], replaceFeatureId: feature.id, problems: data.problems, adaptation: [], conflicts: [], sources: srcList(hits) };
}
