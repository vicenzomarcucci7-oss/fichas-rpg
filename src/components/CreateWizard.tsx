"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { apiFetch } from "@/lib/fetcher";
import type { ParsedRequest } from "@/lib/parse-request";
import { RULE_VERSIONS, SHEET_KINDS, type SheetKind } from "@/rules/doc";
import { CR_LIST } from "@/rules/dnd/data";
import { NEX_VALUES, ELEMENTS } from "@/rules/op/data";
import { Notice, SystemBadge } from "./ui";
import { IconD20, IconEye, IconSpark } from "./icons";

type Preset = { id: string; name: string; system: string; version: string; templates: Record<string, string>; bookIds: string[]; houseRules: { aiRules?: string; hpMethod?: string; variants?: Record<string, boolean> }; isDefault: boolean };
type Book = { id: string; title: string; system: string; version: string; category: string; status: string };
type Template = { id: string; name: string; sheetKind: string; revision: number };

const KIND_HELP: Record<SheetKind, string> = {
  dnd_pc: "Para jogar: um personagem jogador.",
  dnd_monster: "Para enfrentar: monstro, vilão ou chefe com bloco de estatísticas.",
  op_agent: "Para jogar: um agente da Ordem.",
  op_threat: "Para enfrentar: criatura paranormal ou adversário humano.",
};

export function CreateWizard() {
  const router = useRouter();
  const sp = useSearchParams();
  const [request, setRequest] = useState(sp.get("pedido") ?? "");
  const [parsed, setParsed] = useState<ParsedRequest | null>(null);
  const [system, setSystem] = useState<"dnd" | "op" | "">("");
  const [kind, setKind] = useState<SheetKind | "">("");
  const [mode, setMode] = useState<"passo" | "ideia">(sp.get("pedido") ? "ideia" : "passo");
  const [version, setVersion] = useState("");
  const [name, setName] = useState("");
  const [reference, setReference] = useState("");
  const [level, setLevel] = useState(1);
  const [nex, setNex] = useState(5);
  const [vd, setVd] = useState(20);
  const [cr, setCr] = useState("1");
  const [useParty, setUseParty] = useState(false);
  const [party, setParty] = useState({ size: 4, level: 5 });
  const [element, setElement] = useState("");
  const [threatType, setThreatType] = useState<"criatura" | "humano">("criatura");
  const [presets, setPresets] = useState<Preset[]>([]);
  const [books, setBooks] = useState<Book[]>([]);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [presetId, setPresetId] = useState<string>("");
  const [bookIds, setBookIds] = useState<string[]>([]);
  const [templateId, setTemplateId] = useState<string>("");
  const [aiRulesMode, setAiRulesMode] = useState<"livros" | "casa">("livros");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    Promise.all([apiFetch<{ presets: Preset[] }>("/api/presets"), apiFetch<{ books: Book[] }>("/api/books"), apiFetch<{ templates: Template[] }>("/api/templates")]).then(([p, b, t]) => {
      setPresets(p.presets);
      setBooks(b.books);
      setTemplates(t.templates);
    });
  }, []);

  // pedido vindo da página inicial: interpreta por código (sem IA)
  useEffect(() => {
    const p = sp.get("pedido");
    if (p) interpret(p);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function interpret(text: string) {
    if (!text.trim()) return;
    const { parsed } = await apiFetch<{ parsed: ParsedRequest }>("/api/ai/parse", { method: "POST", json: { text } });
    setParsed(parsed);
    setMode("ideia");
    if (parsed.system) setSystem(parsed.system);
    if (parsed.kind) setKind(parsed.kind);
    if (parsed.reference) { setReference(parsed.reference); setName(parsed.reference); }
    if (parsed.level) setLevel(parsed.level);
    if (parsed.nex) setNex(parsed.nex);
    if (parsed.vd) setVd(parsed.vd);
    if (parsed.cr) setCr(parsed.cr);
    if (parsed.party) { setUseParty(true); setParty(parsed.party); }
    if (parsed.element) setElement(parsed.element);
    if (parsed.threatType) setThreatType(parsed.threatType);
  }

  // carrega o conjunto padrão da mesa quando o sistema muda
  useEffect(() => {
    if (!system) return;
    const p = presets.find((x) => x.system === system && x.isDefault) ?? presets.find((x) => x.system === system);
    setPresetId(p?.id ?? "");
  }, [system, presets]);
  const preset = presets.find((p) => p.id === presetId);
  useEffect(() => {
    if (!system) return;
    setVersion(preset?.version ?? (system === "op" ? "op-1" : "dnd-5e-2024"));
    setBookIds(preset?.bookIds ?? []);
    setAiRulesMode((preset?.houseRules.aiRules as "livros" | "casa") ?? "livros");
  }, [preset, system]);
  useEffect(() => {
    if (!kind) return;
    setTemplateId(preset?.templates[kind] ?? `builtin:${kind}`);
  }, [kind, preset]);

  const intentQuestion = parsed && parsed.reference && !parsed.kind && system;
  const missing: string[] = [];
  if (!system) missing.push("Escolha o sistema (D&D ou Ordem Paranormal).");
  if (system && !kind) missing.push(intentQuestion ? `“${parsed?.reference}” é para jogar ou para enfrentar?` : "Escolha o tipo de ficha.");
  if (mode === "ideia" && !request.trim() && !reference.trim()) missing.push("Descreva a ideia ou a referência.");

  const delegated = useMemo(() => {
    if (!kind) return [];
    const d: string[] = [];
    if (mode === "ideia") {
      d.push("A IA sugere: " + ({ dnd_pc: "espécie, classe, subclasse, antecedente, perícias, equipamento e textos", dnd_monster: "tipo, atributos, sentidos, ações e textos", op_agent: "classe, origem, trilha, perícias, ataques e textos", op_threat: "atributos, sentidos, ações, presença e Enigma de Medo" }[kind]) + ".");
      d.push("Você revisa a proposta antes de aplicar; nada é aplicado sem sua confirmação.");
    } else d.push("Você escolhe cada opção; a ficha mostra exatamente o que falta.");
    d.push("O código calcula: " + ({ dnd_pc: "modificadores, proficiência, perícias, salvaguardas, PV, CA, iniciativa, ataques e magias", dnd_monster: "ND/XP, bônus de proficiência, estimativas de PV/CA/ataque", op_agent: "PV, PE, Sanidade, Defesa, perícias e DT de rituais", op_threat: "estimativas por VD, presença perturbadora e defesas" }[kind]) + ".");
    return d;
  }, [kind, mode]);

  async function create() {
    if (missing.length) return;
    setBusy(true);
    setError("");
    try {
      const params: Record<string, unknown> = {};
      if (kind === "dnd_pc") params.level = level;
      if (kind === "op_agent") params.nex = nex;
      if (kind === "op_threat") { params.vd = vd; params.element = threatType === "criatura" ? element || null : null; params.threatType = threatType; }
      if (kind === "dnd_monster") { if (useParty) params.party = party; else params.cr = cr; }
      const r = await apiFetch<{ id: string }>("/api/sheets", {
        method: "POST",
        json: { kind, version, name, presetId: presetId || null, bookIds, templateId, aiRulesMode, request: mode === "ideia" ? request : "", reference: reference || null, params },
      });
      router.push(`/fichas/${r.id}${mode === "ideia" ? "?gerar=1" : ""}`);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  const sysBooks = books.filter((b) => b.system === system);
  const kindTemplates = templates.filter((t) => t.sheetKind === kind);

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8" data-system={system || undefined}>
      <h1 className="h1">Criar ficha</h1>

      <section className="card space-y-3" aria-labelledby="w-pedido">
        <h2 id="w-pedido" className="h2 text-lg">Pedido (opcional)</h2>
        <div className="flex flex-col gap-2 sm:flex-row">
          <label htmlFor="pedido" className="sr-only">O que você quer criar?</label>
          <input id="pedido" className="input flex-1" value={request} onChange={(e) => setRequest(e.target.value)} placeholder="Ex.: Crie o Zoro como agente de Ordem Paranormal com 35% de NEX" />
          <button type="button" className="btn-secondary" onClick={() => interpret(request)}>Interpretar pedido</button>
        </div>
        <p className="hint">A interpretação é feita por código, sem IA. Nada é gerado até você confirmar.</p>
        {parsed && (
          <div className="text-sm" data-testid="parsed">
            <p>Entendido: {[parsed.system && (parsed.system === "op" ? "Ordem Paranormal" : "D&D"), parsed.kind && SHEET_KINDS[parsed.kind].label, parsed.reference && `referência “${parsed.reference}”`, parsed.nex && `NEX ${parsed.nex}%`, parsed.level && `nível ${parsed.level}`, parsed.party && `grupo de ${parsed.party.size} personagens de nível ${parsed.party.level}`, parsed.vd && `VD ${parsed.vd}`, parsed.element && `elemento ${parsed.element}`].filter(Boolean).join(" · ") || "nada específico"}</p>
            {parsed.questions.length > 0 && <ul className="mt-1 list-disc pl-5 text-amber-900">{parsed.questions.map((q) => <li key={q}>{q}</li>)}</ul>}
          </div>
        )}
      </section>

      <section className="card space-y-3" aria-labelledby="w-sistema">
        <h2 id="w-sistema" className="h2 text-lg">1. Sistema</h2>
        <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Sistema">
          {(["dnd", "op"] as const).map((s) => (
            <button key={s} type="button" role="radio" aria-checked={system === s} onClick={() => { setSystem(s); if (kind && SHEET_KINDS[kind].system !== s) setKind(""); }}
              className={`flex min-h-16 items-center gap-3 rounded-xl border-2 p-3 text-left ${system === s ? (s === "op" ? "border-sangue-700 bg-marfim-100" : "border-cobre-500 bg-marfim-100") : "border-stone-200 bg-superficie"}`}>
              {s === "dnd" ? <IconD20 className="h-8 w-8 text-verde-800" /> : <IconEye className="h-8 w-8 text-sangue-700" />}
              <span><strong className="block">{s === "dnd" ? "Dungeons & Dragons" : "Ordem Paranormal RPG"}</strong><span className="text-xs text-stone-600">{s === "dnd" ? "Personagens, monstros e chefes" : "Agentes e ameaças"}</span></span>
            </button>
          ))}
        </div>
      </section>

      {system && (
        <section className="card space-y-3" aria-labelledby="w-tipo">
          <h2 id="w-tipo" className="h2 text-lg">2. {intentQuestion ? `Para jogar ou para enfrentar?` : "Tipo de ficha"}</h2>
          <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Tipo de ficha">
            {(Object.keys(SHEET_KINDS) as SheetKind[]).filter((k) => SHEET_KINDS[k].system === system).map((k) => (
              <button key={k} type="button" role="radio" aria-checked={kind === k} onClick={() => setKind(k)} className={`rounded-xl border-2 p-3 text-left ${kind === k ? "border-cobre-500 bg-marfim-100" : "border-stone-200 bg-superficie"}`}>
                <strong className="block">{SHEET_KINDS[k].label}</strong>
                <span className="text-xs text-stone-600">{KIND_HELP[k]}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {kind && (
        <section className="card space-y-4" aria-labelledby="w-modo">
          <h2 id="w-modo" className="h2 text-lg">3. Como criar</h2>
          <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Modo de criação">
            <button type="button" role="radio" aria-checked={mode === "passo"} onClick={() => setMode("passo")} className={`rounded-xl border-2 p-3 text-left ${mode === "passo" ? "border-cobre-500 bg-marfim-100" : "border-stone-200 bg-superficie"}`}>
              <strong className="block">Montar passo a passo</strong><span className="text-xs text-stone-600">Funciona sem IA. Você escolhe tudo e vê a prévia ao vivo.</span>
            </button>
            <button type="button" role="radio" aria-checked={mode === "ideia"} onClick={() => setMode("ideia")} className={`rounded-xl border-2 p-3 text-left ${mode === "ideia" ? "border-cobre-500 bg-marfim-100" : "border-stone-200 bg-superficie"}`}>
              <strong className="flex items-center gap-1"><IconSpark className="h-4 w-4" /> Gerar a partir de uma ideia</strong><span className="text-xs text-stone-600">Personagem original, fictício ou pessoa real (vira representação fictícia).</span>
            </button>
          </div>
          {mode === "ideia" && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2"><label className="label" htmlFor="ideia">Ideia</label>
                <textarea id="ideia" className="input min-h-20" value={request} onChange={(e) => setRequest(e.target.value)} placeholder="Ex.: espadachim de três espadas, leal ao capitão, perdido sem senso de direção" /></div>
              <div><label className="label" htmlFor="ref">Referência (personagem, pessoa ou obra)</label><input id="ref" className="input" value={reference} onChange={(e) => setReference(e.target.value)} placeholder="Ex.: Zoro" />
                <p className="hint">Se a referência for ambígua, a IA pedirá uma descrição curta.</p></div>
            </div>
          )}
          <div className="grid gap-3 sm:grid-cols-3">
            <div><label className="label" htmlFor="nome">Nome</label><input id="nome" className="input" value={name} onChange={(e) => setName(e.target.value)} /></div>
            <div><label className="label" htmlFor="versao">Versão das regras</label>
              <select id="versao" className="input" value={version} onChange={(e) => setVersion(e.target.value)}>
                {Object.entries(RULE_VERSIONS).filter(([, v]) => v.system === system).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select></div>
            {kind === "dnd_pc" && <div><label className="label" htmlFor="nivel">Nível</label><input id="nivel" type="number" min={1} max={20} className="input" value={level} onChange={(e) => setLevel(Number(e.target.value) || 1)} /></div>}
            {kind === "op_agent" && <div><label className="label" htmlFor="nex">NEX</label><select id="nex" className="input" value={nex} onChange={(e) => setNex(Number(e.target.value))}>{NEX_VALUES.map((n) => <option key={n} value={n}>{n}%</option>)}</select></div>}
            {kind === "op_threat" && <>
              <div><label className="label" htmlFor="tt">Tipo de ameaça</label><select id="tt" className="input" value={threatType} onChange={(e) => setThreatType(e.target.value as "criatura" | "humano")}><option value="criatura">Criatura paranormal</option><option value="humano">Adversário humano</option></select></div>
              <div><label className="label" htmlFor="vd">VD</label><input id="vd" type="number" min={5} max={400} step={5} className="input" value={vd} onChange={(e) => setVd(Number(e.target.value) || 20)} /></div>
              {threatType === "criatura" && <div><label className="label" htmlFor="el">Elemento</label><select id="el" className="input" value={element} onChange={(e) => setElement(e.target.value)}><option value="">Escolher depois</option>{Object.entries(ELEMENTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>}
            </>}
            {kind === "dnd_monster" && <>
              <div><label className="label" htmlFor="alvo">Definir dificuldade por</label><select id="alvo" className="input" value={useParty ? "grupo" : "nd"} onChange={(e) => setUseParty(e.target.value === "grupo")}><option value="nd">ND alvo</option><option value="grupo">Tamanho e nível do grupo</option></select></div>
              {useParty ? (
                <div className="grid grid-cols-2 gap-2">
                  <div><label className="label" htmlFor="ps">Personagens</label><input id="ps" type="number" min={1} max={10} className="input" value={party.size} onChange={(e) => setParty({ ...party, size: Number(e.target.value) || 1 })} /></div>
                  <div><label className="label" htmlFor="pl">Nível</label><input id="pl" type="number" min={1} max={20} className="input" value={party.level} onChange={(e) => setParty({ ...party, level: Number(e.target.value) || 1 })} /></div>
                </div>
              ) : (
                <div><label className="label" htmlFor="cr">ND</label><select id="cr" className="input" value={cr} onChange={(e) => setCr(e.target.value)}>{CR_LIST.map((c) => <option key={c} value={c}>{c}</option>)}</select></div>
              )}
            </>}
          </div>
        </section>
      )}

      {kind && (
        <section className="card space-y-3" aria-labelledby="w-fontes">
          <h2 id="w-fontes" className="h2 text-lg">4. Fontes desta ficha</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label className="label" htmlFor="preset">Conjunto da mesa</label>
              <select id="preset" className="input" value={presetId} onChange={(e) => setPresetId(e.target.value)}>
                <option value="">Nenhum (só a base integrada)</option>
                {presets.filter((p) => p.system === system).map((p) => <option key={p.id} value={p.id}>{p.name}{p.isDefault ? " (padrão)" : ""}</option>)}</select>
              <p className="hint">Carregado automaticamente. As mudanças abaixo valem só para esta ficha.</p></div>
            <div><label className="label" htmlFor="tpl">Modelo de ficha para o PDF</label>
              <select id="tpl" className="input" value={templateId} onChange={(e) => setTemplateId(e.target.value)}>
                <option value={`builtin:${kind}`}>Layout próprio (A4)</option>
                {kindTemplates.map((t) => <option key={t.id} value={t.id}>{t.name} (rev. {t.revision})</option>)}</select></div>
          </div>
          <fieldset><legend className="label">Livros habilitados nesta ficha</legend>
            {sysBooks.length === 0 ? <p className="text-sm text-stone-600">Nenhum livro deste sistema na biblioteca. A ficha usa só a base integrada; campos sem regra integrada ficam como pendência manual.</p> : (
              <div className="grid gap-1 sm:grid-cols-2">{sysBooks.map((b) => (
                <label key={b.id} className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-5 w-5" checked={bookIds.includes(b.id)} onChange={(e) => setBookIds(e.target.checked ? [...bookIds, b.id] : bookIds.filter((x) => x !== b.id))} />{b.title}<span className="text-xs text-stone-500">({b.category})</span></label>
              ))}</div>
            )}
          </fieldset>
          <div><label className="label" htmlFor="airules">Sugestões da IA</label>
            <select id="airules" className="input sm:w-80" value={aiRulesMode} onChange={(e) => setAiRulesMode(e.target.value as "livros" | "casa")}><option value="livros">Somente regras dos livros</option><option value="casa">Permitir regras da casa</option></select></div>
        </section>
      )}

      {kind && (
        <section className="card space-y-2 border-cobre-500" aria-labelledby="w-resumo" data-testid="summary">
          <h2 id="w-resumo" className="h2 text-lg">Resumo antes de criar</h2>
          <div className="flex flex-wrap items-center gap-2"><SystemBadge system={system} /><strong>{SHEET_KINDS[kind].label}</strong><span className="text-sm text-stone-600">{RULE_VERSIONS[version as keyof typeof RULE_VERSIONS]?.label}</span></div>
          <ul className="list-disc pl-5 text-sm">
            <li>Modo: {mode === "passo" ? "montar passo a passo" : "gerar a partir de uma ideia"}{reference && ` · referência: ${reference}`}</li>
            {mode === "ideia" && request && <li>Pedido: “{request}”</li>}
            <li>Parâmetros: {kind === "dnd_pc" ? `nível ${level}` : kind === "op_agent" ? `NEX ${nex}%` : kind === "op_threat" ? `${threatType === "criatura" ? "criatura" : "humano"}, VD ${vd}${element ? `, ${element}` : ""}` : useParty ? `grupo de ${party.size} personagens de nível ${party.level}` : `ND ${cr}`}</li>
            <li>Modelo: {templateId.startsWith("builtin:") ? "layout próprio" : kindTemplates.find((t) => t.id === templateId)?.name}</li>
            <li>Livros: {bookIds.map((id) => books.find((b) => b.id === id)?.title).filter(Boolean).join(", ") || "nenhum"}</li>
            <li>Regras para sugestões: {aiRulesMode === "livros" ? "somente livros" : "regras da casa permitidas"}</li>
            {delegated.map((d) => <li key={d}>{d}</li>)}
          </ul>
          {missing.length > 0 && <Notice kind="warn"><strong>Falta decidir:</strong> {missing.join(" ")}</Notice>}
          {error && <Notice kind="error">{error}</Notice>}
          <button type="button" className={system === "op" ? "btn-op" : "btn-primary"} disabled={busy || missing.length > 0} onClick={create}>
            {busy ? "Criando…" : mode === "ideia" ? "Criar e gerar proposta" : "Criar e começar"}
          </button>
        </section>
      )}
      {!kind && missing.length > 0 && <Notice kind="info">{missing.join(" ")}</Notice>}
    </div>
  );
}
