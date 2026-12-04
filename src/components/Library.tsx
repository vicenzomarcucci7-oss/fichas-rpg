"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "@/lib/fetcher";
import { Notice, SystemBadge } from "./ui";
import { RULE_VERSIONS, SHEET_KINDS } from "@/rules/doc";
import { IconAlert, IconBook, IconCheck, IconFile } from "./icons";

type Book = { id: string; title: string; system: string; version: string; edition: string; language: string; category: string; status: string; progress: number; pageCount: number; ocrPages: number; failedPages: { page: number; reason: string }[]; revision: number; error: string | null };
type Template = { id: string; name: string; system: string; sheetKind: string; mode: string; revision: number; version: string | null; versionConfirmed: boolean; validatedAt: string | null; mapping: Record<string, unknown>; pageCount: number };
type Builtin = { id: string; name: string; sheetKind: string; system: string };
type Preset = { id: string; name: string; system: string; version: string; templates: Record<string, string>; bookIds: string[]; houseRules: { hpMethod?: string; aiRules?: string; variants?: Record<string, boolean> }; isDefault: boolean };

const CAT = { basico: "Básico", suplemento: "Suplemento", casa: "Regras da casa" } as Record<string, string>;
const STATUS: Record<string, { label: string; cls: string }> = {
  pendente: { label: "Na fila", cls: "bg-stone-200 text-stone-800" },
  processando: { label: "Processando", cls: "bg-sky-100 text-sky-900" },
  pronto: { label: "Pronto", cls: "bg-emerald-100 text-emerald-900" },
  parcial: { label: "Pronto com falhas", cls: "bg-amber-100 text-amber-900" },
  erro: { label: "Erro", cls: "bg-red-100 text-red-900" },
};

export function Library() {
  const [books, setBooks] = useState<Book[]>([]);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [builtin, setBuiltin] = useState<Builtin[]>([]);
  const [presets, setPresets] = useState<Preset[]>([]);
  const [msg, setMsg] = useState<{ kind: "ok" | "error" | "info"; text: string } | null>(null);
  const load = useCallback(async () => {
    const [b, t, p] = await Promise.all([apiFetch<{ books: Book[] }>("/api/books"), apiFetch<{ templates: Template[]; builtin: Builtin[] }>("/api/templates"), apiFetch<{ presets: Preset[] }>("/api/presets")]);
    setBooks(b.books);
    setTemplates(t.templates);
    setBuiltin(t.builtin);
    setPresets(p.presets);
  }, []);
  useEffect(() => { load(); }, [load]);
  // acompanha o progresso de indexação
  useEffect(() => {
    if (!books.some((b) => b.status === "pendente" || b.status === "processando")) return;
    const t = setInterval(async () => setBooks((await apiFetch<{ books: Book[] }>("/api/books")).books), 1500);
    return () => clearInterval(t);
  }, [books]);

  return (
    <div className="mx-auto max-w-6xl space-y-10 px-4 py-8">
      <div>
        <h1 className="h1">Livros e modelos</h1>
        <p className="mt-1 text-stone-700">Cadastre uma vez: livros, fichas em branco e o conjunto padrão de cada mesa. Novas fichas reaproveitam tudo sem novo upload.</p>
      </div>
      {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}
      <BooksSection books={books} onChange={load} setMsg={setMsg} />
      <PresetsSection presets={presets} books={books} templates={templates} builtin={builtin} onChange={load} setMsg={setMsg} />
      <TemplatesSection templates={templates} builtin={builtin} onChange={load} setMsg={setMsg} />
    </div>
  );
}

type SetMsg = (m: { kind: "ok" | "error" | "info"; text: string } | null) => void;

function BooksSection({ books, onChange, setMsg }: { books: Book[]; onChange: () => void; setMsg: SetMsg }) {
  const [system, setSystem] = useState("dnd");
  const [busy, setBusy] = useState(false);
  async function upload(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    setBusy(true);
    setMsg(null);
    try {
      const r = await apiFetch<{ reused: boolean; message?: string }>("/api/books", { method: "POST", body: new FormData(form) });
      setMsg({ kind: r.reused ? "info" : "ok", text: r.reused ? r.message! : "Livro enviado. A indexação acontece em segundo plano." });
      form.reset();
      onChange();
    } catch (err) {
      setMsg({ kind: "error", text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  }
  return (
    <section aria-labelledby="sec-livros">
      <h2 id="sec-livros" className="h2 flex items-center gap-2"><IconBook /> Biblioteca de livros</h2>
      <p className="text-sm text-stone-700">Somente PDFs que você tem autorização para usar. Os arquivos ficam privados na sua conta.</p>
      <form onSubmit={upload} className="card mt-3 grid gap-3 md:grid-cols-3" aria-label="Enviar livro">
        <div className="md:col-span-3"><label className="label" htmlFor="b-file">Arquivo PDF</label><input id="b-file" name="file" type="file" accept="application/pdf" required className="input py-2" /></div>
        <div><label className="label" htmlFor="b-title">Título</label><input id="b-title" name="title" className="input" required /></div>
        <div><label className="label" htmlFor="b-system">Sistema</label>
          <select id="b-system" name="system" className="input" value={system} onChange={(e) => setSystem(e.target.value)}>
            <option value="dnd">Dungeons &amp; Dragons</option><option value="op">Ordem Paranormal</option>
          </select></div>
        <div><label className="label" htmlFor="b-version">Versão das regras</label>
          <select id="b-version" name="version" className="input">
            {Object.entries(RULE_VERSIONS).filter(([, v]) => v.system === system).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </select></div>
        <div><label className="label" htmlFor="b-edition">Edição ou revisão</label><input id="b-edition" name="edition" className="input" placeholder="Ex.: 1ª impressão" /></div>
        <div><label className="label" htmlFor="b-lang">Idioma</label><input id="b-lang" name="language" className="input" defaultValue="pt-BR" /></div>
        <div><label className="label" htmlFor="b-cat">Categoria</label>
          <select id="b-cat" name="category" className="input"><option value="basico">Básico</option><option value="suplemento">Suplemento</option><option value="casa">Regras da casa</option></select></div>
        <label className="flex items-start gap-2 text-sm md:col-span-2"><input type="checkbox" name="authorized" value="sim" required className="mt-1 h-5 w-5" /> Declaro que tenho autorização para utilizar este livro.</label>
        <div className="flex items-end"><button className="btn-primary w-full" disabled={busy}>{busy ? "Enviando…" : "Enviar livro"}</button></div>
      </form>
      <ul className="mt-4 space-y-2" aria-label="Livros cadastrados">
        {books.length === 0 && <li className="text-sm text-stone-600">Nenhum livro cadastrado.</li>}
        {books.map((b) => (
          <li key={b.id} className="card flex flex-wrap items-center gap-3" data-testid="book-item">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <SystemBadge system={b.system} />
                <strong>{b.title}</strong>
                <span className="badge bg-stone-100 text-stone-800">{CAT[b.category]}</span>
                <span className={`badge ${STATUS[b.status]?.cls}`}>{b.status === "pronto" ? <IconCheck className="h-3.5 w-3.5" /> : b.status === "erro" || b.status === "parcial" ? <IconAlert className="h-3.5 w-3.5" /> : null}{STATUS[b.status]?.label}</span>
              </div>
              <p className="text-xs text-stone-600">{RULE_VERSIONS[b.version as keyof typeof RULE_VERSIONS]?.label} · {b.edition || "edição não informada"} · {b.language} · revisão {b.revision} · {b.pageCount} páginas{b.ocrPages ? ` · ${b.ocrPages} com OCR` : ""}</p>
              {(b.status === "processando" || b.status === "pendente") && (
                <div className="mt-1 h-2 w-full max-w-sm overflow-hidden rounded bg-stone-200" role="progressbar" aria-valuenow={b.progress} aria-valuemin={0} aria-valuemax={100} aria-label={`Progresso de ${b.title}`}>
                  <div className="h-full bg-verde-700 transition-all" style={{ width: `${b.progress}%` }} />
                </div>
              )}
              {b.failedPages.length > 0 && (
                <details className="mt-1 text-xs text-amber-900"><summary>{b.failedPages.length} página(s) com falha</summary>
                  <ul>{b.failedPages.map((f) => <li key={f.page}>Página do arquivo {f.page}: {f.reason}</li>)}</ul>
                </details>
              )}
              {b.error && <p className="text-xs text-red-800">{b.error}</p>}
            </div>
            <div className="flex flex-wrap gap-2">
              <Link href={`/livros/${b.id}`} className="btn-secondary btn-sm">Abrir</Link>
              <label className="btn-secondary btn-sm cursor-pointer">Substituir arquivo
                <input type="file" accept="application/pdf" className="sr-only" onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  const fd = new FormData();
                  fd.append("file", f);
                  try { const r = await apiFetch<{ message?: string }>(`/api/books/${b.id}/replace`, { method: "POST", body: fd }); setMsg({ kind: "ok", text: r.message ?? "Arquivo substituído; nova revisão em indexação." }); onChange(); } catch (err) { setMsg({ kind: "error", text: (err as Error).message }); }
                }} /></label>
              <button className="btn-danger btn-sm" onClick={async () => { if (confirm(`Excluir "${b.title}"?`)) { await apiFetch(`/api/books/${b.id}`, { method: "DELETE" }); onChange(); } }}>Excluir</button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function PresetsSection({ presets, books, templates, builtin, onChange, setMsg }: { presets: Preset[]; books: Book[]; templates: Template[]; builtin: Builtin[]; onChange: () => void; setMsg: SetMsg }) {
  const empty = (): Preset => ({ id: "", name: "", system: "dnd", version: "dnd-5e-2024", templates: {}, bookIds: [], houseRules: { hpMethod: "media", aiRules: "livros", variants: {} }, isDefault: true });
  const [edit, setEdit] = useState<Preset | null>(null);
  async function save() {
    if (!edit) return;
    try {
      const body = { name: edit.name, system: edit.system, version: edit.version, templates: edit.templates, bookIds: edit.bookIds, houseRules: edit.houseRules, isDefault: edit.isDefault };
      if (edit.id) await apiFetch(`/api/presets/${edit.id}`, { method: "PUT", json: body });
      else await apiFetch("/api/presets", { method: "POST", json: body });
      setEdit(null);
      setMsg({ kind: "ok", text: "Conjunto da mesa salvo." });
      onChange();
    } catch (e) { setMsg({ kind: "error", text: (e as Error).message }); }
  }
  const kinds = Object.entries(SHEET_KINDS).filter(([, k]) => k.system === edit?.system);
  return (
    <section aria-labelledby="sec-mesas">
      <div className="flex items-center justify-between gap-2">
        <h2 id="sec-mesas" className="h2">Conjuntos padrão por mesa</h2>
        <button className="btn-primary btn-sm" onClick={() => setEdit(empty())}>Novo conjunto</button>
      </div>
      <p className="text-sm text-stone-700">Sistema, versão, modelo de ficha e livros habilitados. Carregado automaticamente ao iniciar uma ficha.</p>
      <ul className="mt-3 grid gap-2 md:grid-cols-2">
        {presets.map((p) => (
          <li key={p.id} className="card" data-testid="preset-item">
            <div className="flex items-center gap-2"><SystemBadge system={p.system} /><strong>{p.name}</strong>{p.isDefault && <span className="badge bg-cobre-500 text-white">Padrão</span>}</div>
            <p className="mt-1 text-xs text-stone-600">{RULE_VERSIONS[p.version as keyof typeof RULE_VERSIONS]?.label}</p>
            <p className="text-xs text-stone-600">Livros: {p.bookIds.map((id) => books.find((b) => b.id === id)?.title ?? "(removido)").join(", ") || "nenhum"}</p>
            <p className="text-xs text-stone-600">Modelos: {Object.entries(p.templates).map(([k, t]) => `${SHEET_KINDS[k as keyof typeof SHEET_KINDS]?.short}: ${templates.find((x) => x.id === t)?.name ?? builtin.find((x) => x.id === t)?.name ?? "layout próprio"}`).join(" · ") || "layouts próprios"}</p>
            <div className="mt-2 flex gap-2">
              <button className="btn-secondary btn-sm" onClick={() => setEdit(p)}>Editar</button>
              <button className="btn-danger btn-sm" onClick={async () => { if (confirm("Excluir conjunto?")) { await apiFetch(`/api/presets/${p.id}`, { method: "DELETE" }); onChange(); } }}>Excluir</button>
            </div>
          </li>
        ))}
        {presets.length === 0 && <li className="text-sm text-stone-600">Nenhum conjunto salvo.</li>}
      </ul>
      {edit && (
        <div className="card mt-4 space-y-3" role="region" aria-label="Editar conjunto da mesa">
          <div className="grid gap-3 md:grid-cols-3">
            <div><label className="label" htmlFor="p-name">Nome da mesa</label><input id="p-name" className="input" value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></div>
            <div><label className="label" htmlFor="p-system">Sistema</label>
              <select id="p-system" className="input" value={edit.system} onChange={(e) => { const s = e.target.value; setEdit({ ...edit, system: s, version: s === "op" ? "op-1" : "dnd-5e-2024", bookIds: [], templates: {} }); }}>
                <option value="dnd">Dungeons &amp; Dragons</option><option value="op">Ordem Paranormal</option></select></div>
            <div><label className="label" htmlFor="p-version">Versão</label>
              <select id="p-version" className="input" value={edit.version} onChange={(e) => setEdit({ ...edit, version: e.target.value })}>
                {Object.entries(RULE_VERSIONS).filter(([, v]) => v.system === edit.system).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select></div>
          </div>
          <fieldset><legend className="label">Modelo de ficha por tipo</legend>
            <div className="grid gap-3 md:grid-cols-2">
              {kinds.map(([k, info]) => (
                <div key={k}><label className="label text-xs" htmlFor={`p-t-${k}`}>{info.label}</label>
                  <select id={`p-t-${k}`} className="input" value={edit.templates[k] ?? `builtin:${k}`} onChange={(e) => setEdit({ ...edit, templates: { ...edit.templates, [k]: e.target.value } })}>
                    <option value={`builtin:${k}`}>Layout próprio (A4)</option>
                    {templates.filter((t) => t.sheetKind === k).map((t) => <option key={t.id} value={t.id}>{t.name} (rev. {t.revision})</option>)}
                  </select></div>
              ))}
            </div>
          </fieldset>
          <fieldset><legend className="label">Livros habilitados</legend>
            <div className="grid gap-1 md:grid-cols-2">
              {books.filter((b) => b.system === edit.system).map((b) => (
                <label key={b.id} className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-5 w-5" checked={edit.bookIds.includes(b.id)} onChange={(e) => setEdit({ ...edit, bookIds: e.target.checked ? [...edit.bookIds, b.id] : edit.bookIds.filter((x) => x !== b.id) })} />
                  {b.title} <span className="text-xs text-stone-500">({CAT[b.category]}{b.version !== edit.version ? ", outra versão" : ""})</span></label>
              ))}
              {books.filter((b) => b.system === edit.system).length === 0 && <p className="text-sm text-stone-600">Nenhum livro deste sistema.</p>}
            </div>
          </fieldset>
          <div className="grid gap-3 md:grid-cols-3">
            {edit.system === "dnd" && (
              <div><label className="label" htmlFor="p-hp">Pontos de vida</label>
                <select id="p-hp" className="input" value={edit.houseRules.hpMethod ?? "media"} onChange={(e) => setEdit({ ...edit, houseRules: { ...edit.houseRules, hpMethod: e.target.value } })}>
                  <option value="media">Média fixa</option><option value="rolado">Vida rolada</option></select></div>
            )}
            <div><label className="label" htmlFor="p-ai">Sugestões da IA</label>
              <select id="p-ai" className="input" value={edit.houseRules.aiRules ?? "livros"} onChange={(e) => setEdit({ ...edit, houseRules: { ...edit.houseRules, aiRules: e.target.value } })}>
                <option value="livros">Somente regras dos livros</option><option value="casa">Permitir regras da casa</option></select></div>
            {edit.system === "op" && (
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-5 w-5" checked={!!edit.houseRules.variants?.determinacao} onChange={(e) => setEdit({ ...edit, houseRules: { ...edit.houseRules, variants: { ...edit.houseRules.variants, determinacao: e.target.checked } } })} />
                Variante de suplemento: Determinação</label>
            )}
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-5 w-5" checked={edit.isDefault} onChange={(e) => setEdit({ ...edit, isDefault: e.target.checked })} /> Usar como padrão deste sistema</label>
          </div>
          <div className="flex gap-2"><button className="btn-primary" onClick={save}>Salvar conjunto</button><button className="btn-ghost" onClick={() => setEdit(null)}>Cancelar</button></div>
        </div>
      )}
    </section>
  );
}

function TemplatesSection({ templates, builtin, onChange, setMsg }: { templates: Template[]; builtin: Builtin[]; onChange: () => void; setMsg: SetMsg }) {
  const [kind, setKind] = useState("dnd_pc");
  const [busy, setBusy] = useState(false);
  const sys = SHEET_KINDS[kind as keyof typeof SHEET_KINDS].system;
  return (
    <section aria-labelledby="sec-modelos">
      <h2 id="sec-modelos" className="h2 flex items-center gap-2"><IconFile /> Modelos de ficha</h2>
      <p className="text-sm text-stone-700">Envie a ficha em branco uma vez. PDFs preenchíveis têm os campos detectados; PDFs estáticos recebem um mapa de posições. Tipos sem PDF usam o layout próprio.</p>
      <form className="card mt-3 grid gap-3 md:grid-cols-4" aria-label="Cadastrar modelo de ficha" onSubmit={async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        setBusy(true);
        try {
          const r = await apiFetch<{ template: { id: string }; detected: { mode: string; fields: number; autoMapped: number } }>("/api/templates", { method: "POST", body: new FormData(form) });
          setMsg({ kind: "ok", text: `Modelo cadastrado (${r.detected.mode === "preenchivel" ? `preenchível, ${r.detected.fields} campos, ${r.detected.autoMapped} mapeados automaticamente` : "estático: defina as posições"}).` });
          form.reset();
          onChange();
          location.href = `/modelos/${r.template.id}`;
        } catch (err) { setMsg({ kind: "error", text: (err as Error).message }); } finally { setBusy(false); }
      }}>
        <div className="md:col-span-4"><label className="label" htmlFor="t-file">PDF da ficha em branco</label><input id="t-file" name="file" type="file" accept="application/pdf" required className="input py-2" /></div>
        <div><label className="label" htmlFor="t-name">Nome</label><input id="t-name" name="name" className="input" required /></div>
        <div><label className="label" htmlFor="t-kind">Tipo de ficha</label>
          <select id="t-kind" name="sheetKind" className="input" value={kind} onChange={(e) => setKind(e.target.value)}>
            {Object.entries(SHEET_KINDS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select></div>
        <div><label className="label" htmlFor="t-version">Versão (se souber)</label>
          <select id="t-version" name="version" className="input" defaultValue="">
            <option value="">Não confirmada</option>
            {Object.entries(RULE_VERSIONS).filter(([, v]) => v.system === sys).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select></div>
        <div className="flex items-end"><button className="btn-primary w-full" disabled={busy}>{busy ? "Analisando…" : "Cadastrar modelo"}</button></div>
      </form>
      <ul className="mt-4 grid gap-2 md:grid-cols-2">
        {templates.map((t) => (
          <li key={t.id} className="card" data-testid="template-item">
            <div className="flex flex-wrap items-center gap-2"><SystemBadge system={t.system} /><strong>{t.name}</strong></div>
            <p className="mt-1 text-xs text-stone-600">{SHEET_KINDS[t.sheetKind as keyof typeof SHEET_KINDS]?.label} · {t.mode === "preenchivel" ? "PDF preenchível" : "PDF estático"} · revisão {t.revision} · {t.pageCount} página(s)</p>
            <p className="text-xs">{t.versionConfirmed ? <span className="text-emerald-800">Versão: {RULE_VERSIONS[t.version as keyof typeof RULE_VERSIONS]?.label}</span> : <span className="text-amber-800">Versão não confirmada</span>} · {t.validatedAt ? <span className="text-emerald-800">Mapeamento validado</span> : <span className="text-amber-800">Mapeamento não validado</span>}</p>
            <div className="mt-2 flex gap-2">
              <Link className="btn-secondary btn-sm" href={`/modelos/${t.id}`}>Configurar mapeamento</Link>
              <button className="btn-danger btn-sm" onClick={async () => { if (confirm("Excluir modelo?")) { await apiFetch(`/api/templates/${t.id}`, { method: "DELETE" }); onChange(); } }}>Excluir</button>
            </div>
          </li>
        ))}
        {builtin.map((b) => (
          <li key={b.id} className="card border-dashed bg-marfim-50">
            <div className="flex items-center gap-2"><SystemBadge system={b.system} /><strong>{b.name}</strong></div>
            <p className="mt-1 text-xs text-stone-600">Layout embutido, usado quando não há PDF cadastrado para o tipo. Sempre disponível.</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
