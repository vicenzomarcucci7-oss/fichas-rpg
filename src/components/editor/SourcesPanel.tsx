"use client";
import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/fetcher";
import type { SheetDoc, Sources } from "@/rules/doc";
import { Notice } from "../ui";
import type { Upd } from "./common";

type Book = { id: string; title: string; system: string; version: string; category: string; status: string; revision: number };
type Template = { id: string; name: string; sheetKind: string; revision: number };
type Hit = { chunkId: string; bookId: string; bookTitle: string; category: string; pageIndex: number; printedLabel: string | null; snippet: string };

/** Fontes da ficha: livros habilitados nesta ficha, modelo do PDF, busca com "Ver fonte" e escolha em conflitos. */
export function SourcesPanel({ sheetId, doc, upd, sources, onSources }: { sheetId: string; doc: SheetDoc; upd: Upd; sources: Sources; onSources: (s: Sources) => void }) {
  const [books, setBooks] = useState<Book[]>([]);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<Hit[] | null>(null);
  const [conflict, setConflict] = useState<{ books: { id: string; title: string }[] } | null>(null);
  const [notes, setNotes] = useState<string[]>([]);
  const [msg, setMsg] = useState("");
  useEffect(() => {
    apiFetch<{ books: Book[] }>("/api/books").then((r) => setBooks(r.books.filter((b) => b.system === doc.system)));
    apiFetch<{ templates: Template[] }>("/api/templates").then((r) => setTemplates(r.templates.filter((t) => t.sheetKind === doc.kind)));
  }, [doc.system, doc.kind]);
  const enabled = sources.books.map((b) => b.id);

  async function save(body: { bookIds?: string[]; templateId?: string }) {
    // atualização otimista: a caixa reflete a escolha na hora; o servidor confirma e registra a revisão
    if (body.bookIds) onSources({ ...sources, books: body.bookIds.map((id) => sources.books.find((x) => x.id === id) ?? { id, title: books.find((x) => x.id === id)?.title ?? "", revision: books.find((x) => x.id === id)?.revision ?? 1, edition: "", category: "" }) });
    try {
      const r = await apiFetch<{ sources: Sources }>(`/api/sheets/${sheetId}`, { method: "PUT", json: body });
      onSources(r.sources);
      setMsg("Fontes desta ficha atualizadas (as outras fichas não mudam).");
    } catch (e) { setMsg((e as Error).message); }
  }

  async function search(e: React.FormEvent) {
    e.preventDefault();
    const r = await apiFetch<{ hits: Hit[]; conflict: typeof conflict; notReady: { title: string; status: string }[]; missingBooks: number }>(`/api/sources/search?${new URLSearchParams({ q, system: doc.system, version: doc.version, books: enabled.join(",") })}`);
    setHits(r.hits);
    setConflict(r.conflict);
    const n: string[] = [];
    if (!enabled.length) n.push("Nenhum livro habilitado nesta ficha.");
    r.notReady.forEach((b) => n.push(`“${b.title}” ainda não está pronto (${b.status}).`));
    if (r.missingBooks) n.push(`${r.missingBooks} livro(s) desta ficha não existem mais na biblioteca.`);
    setNotes(n);
  }

  const topicKey = `conflito.${q.trim().toLowerCase()}`;
  const chosen = doc.manual[topicKey];

  return (
    <div className="space-y-5">
      <fieldset>
        <legend className="label">Livros habilitados nesta ficha</legend>
        {books.length === 0 && <p className="text-sm text-stone-600">Nenhum livro deste sistema na biblioteca.</p>}
        {books.map((b) => (
          <label key={b.id} className="flex min-h-9 items-center gap-2 text-sm">
            <input type="checkbox" className="h-5 w-5" checked={enabled.includes(b.id)} onChange={(e) => save({ bookIds: e.target.checked ? [...enabled, b.id] : enabled.filter((x) => x !== b.id) })} />
            {b.title} <span className="text-xs text-stone-500">({b.category}, rev. {b.revision}{b.status !== "pronto" ? `, ${b.status}` : ""})</span>
          </label>
        ))}
        {sources.books.filter((s) => !books.some((b) => b.id === s.id)).map((s) => <p key={s.id} className="text-sm text-red-800">“{s.title}” foi usado nesta ficha mas não está mais na biblioteca.</p>)}
      </fieldset>
      <div>
        <label className="label" htmlFor="src-tpl">Modelo de ficha do PDF</label>
        <select id="src-tpl" className="input" value={sources.template?.id ?? `builtin:${doc.kind}`} onChange={(e) => save({ templateId: e.target.value })}>
          <option value={`builtin:${doc.kind}`}>Layout próprio (A4)</option>
          {templates.map((t) => <option key={t.id} value={t.id}>{t.name} (rev. {t.revision})</option>)}
        </select>
        <p className="hint">Registrado na ficha: {sources.template?.name} rev. {sources.template?.revision}{sources.presetName ? ` · conjunto “${sources.presetName}”` : ""} · base: {sources.rulesBase}</p>
      </div>
      {msg && <Notice kind="info">{msg}</Notice>}

      <form onSubmit={search} className="space-y-2 border-t border-stone-200 pt-3" role="search">
        <label className="label" htmlFor="src-q">Buscar nos livros habilitados</label>
        <div className="flex gap-2"><input id="src-q" className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ex.: pontos de vida" /><button className="btn-secondary">Buscar</button></div>
      </form>
      {notes.map((n) => <Notice key={n} kind="warn">{n}</Notice>)}
      {hits && hits.length === 0 && <p className="text-sm text-stone-600">Nenhum trecho encontrado. Nada será inventado: sem fonte, a regra fica como pendência ou regra da casa.</p>}
      {hits && hits.length > 0 && (
        <ul className="space-y-2">{hits.map((h) => (
          <li key={h.chunkId} className="rounded-lg border border-stone-200 bg-superficie p-2 text-sm">
            <p className="font-semibold">{h.bookTitle} <span className="text-xs font-normal text-stone-600">· página do arquivo {h.pageIndex} · {h.printedLabel ? `impressa ${h.printedLabel}` : "numeração impressa não identificada"}</span></p>
            <p className="text-stone-700"><Highlight text={h.snippet} /></p>
            <div className="mt-1 flex flex-wrap gap-2">
              <a className="btn-secondary btn-sm" href={`/livros/${h.bookId}?pagina=${h.pageIndex}`} target="_blank" rel="noreferrer">Ver fonte</a>
            </div>
          </li>
        ))}</ul>
      )}
      {conflict && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm" data-testid="conflict">
          <p className="font-semibold text-amber-900">Fontes habilitadas tratam “{q}” de formas diferentes. Qual regra a mesa adota?</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {conflict.books.map((b) => (
              <button key={b.id} type="button" className={chosen?.value === b.id ? "btn-primary btn-sm" : "btn-secondary btn-sm"} onClick={() => upd((d) => { d.manual[topicKey] = { value: b.id, origin: `Mesa adotou a regra de “${b.title}” para “${q.trim()}”` }; })}>Adotar: {b.title}</button>
            ))}
          </div>
          {chosen && <p className="mt-1 text-xs">Decisão registrada nesta ficha: {chosen.origin}.</p>}
        </div>
      )}
      <ConflictList doc={doc} />
    </div>
  );
}

function ConflictList({ doc }: { doc: SheetDoc }) {
  const list = Object.entries(doc.manual).filter(([k]) => k.startsWith("conflito."));
  if (!list.length) return null;
  return <div className="text-xs text-stone-700"><p className="font-semibold">Decisões de conflito registradas:</p><ul className="list-disc pl-4">{list.map(([k, v]) => <li key={k}>{v.origin}</li>)}</ul></div>;
}

/** O destaque vem do ts_headline delimitado por « »; renderizado como texto, sem HTML. */
function Highlight({ text }: { text: string }) {
  return <>{text.split(/(«[^»]*»)/).map((p, i) => (p.startsWith("«") ? <mark key={i}>{p.slice(1, -1)}</mark> : <span key={i}>{p}</span>))}</>;
}
