"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "@/lib/fetcher";
import { SHEET_KINDS, RULE_VERSIONS } from "@/rules/doc";
import { Notice, SystemBadge } from "./ui";

type Row = { id: string; name: string; system: string; version: string; kind: string; status: string; updatedAt: string; subtitle: string; originSheetId: string | null };

export function SheetList() {
  const router = useRouter();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [q, setQ] = useState("");
  const [system, setSystem] = useState("");
  const [kind, setKind] = useState("");
  const [msg, setMsg] = useState<{ kind: "ok" | "error" | "warn"; text: string } | null>(null);
  const load = useCallback(async () => {
    const r = await apiFetch<{ sheets: Row[] }>(`/api/sheets?${new URLSearchParams({ q, system, kind })}`);
    setRows(r.sheets);
  }, [q, system, kind]);
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [load]);

  async function importJson(file: File) {
    setMsg(null);
    let data: unknown;
    try { data = JSON.parse(await file.text()); } catch { setMsg({ kind: "error", text: "O arquivo não é um JSON válido." }); return; }
    try {
      const r = await apiFetch<{ id: string; warnings: string[] }>("/api/sheets/import", { method: "POST", json: data });
      setMsg({ kind: r.warnings.length ? "warn" : "ok", text: `Ficha importada.${r.warnings.length ? " Avisos: " + r.warnings.join(" ") : ""}` });
      load();
    } catch (e) { setMsg({ kind: "error", text: `Importação recusada: ${(e as Error).message}` }); }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-4 px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="h1">Minhas fichas</h1>
        <div className="flex gap-2">
          <Link href="/criar" className="btn-primary">Criar ficha</Link>
          <label className="btn-secondary cursor-pointer">Importar JSON<input type="file" accept="application/json,.json" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) importJson(f); e.target.value = ""; }} /></label>
        </div>
      </div>
      <div className="card grid gap-3 sm:grid-cols-3" role="search">
        <div><label className="label" htmlFor="f-q">Buscar por nome</label><input id="f-q" className="input" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <div><label className="label" htmlFor="f-s">Sistema</label><select id="f-s" className="input" value={system} onChange={(e) => { setSystem(e.target.value); setKind(""); }}><option value="">Todos</option><option value="dnd">D&amp;D</option><option value="op">Ordem Paranormal</option></select></div>
        <div><label className="label" htmlFor="f-k">Tipo</label><select id="f-k" className="input" value={kind} onChange={(e) => setKind(e.target.value)}><option value="">Todos</option>{Object.entries(SHEET_KINDS).filter(([, v]) => !system || v.system === system).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select></div>
      </div>
      {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}
      {rows === null ? <p>Carregando…</p> : rows.length === 0 ? <p className="text-stone-700">Nenhuma ficha encontrada.</p> : (
        <ul className="grid gap-3 md:grid-cols-2">
          {rows.map((r) => (
            <li key={r.id} className={`card border-l-4 ${r.system === "op" ? "border-l-sangue-700" : "border-l-stone-500"}`} data-testid="sheet-item">
              <div className="flex flex-wrap items-center gap-2">
                <SystemBadge system={r.system} />
                <span className="badge bg-stone-100 text-stone-800">{SHEET_KINDS[r.kind as keyof typeof SHEET_KINDS]?.short}</span>
                <span className={`badge ${r.status === "completa" ? "bg-emerald-100 text-emerald-900" : "bg-amber-100 text-amber-900"}`}>{r.status === "completa" ? "Completa" : "Rascunho"}</span>
              </div>
              <h2 className="mt-1 text-lg font-bold"><Link href={`/fichas/${r.id}`} className="hover:underline">{r.name}</Link></h2>
              <p className="text-sm text-stone-700">{r.subtitle || "—"}</p>
              <p className="text-xs text-stone-500">{RULE_VERSIONS[r.version as keyof typeof RULE_VERSIONS]?.label} · atualizada em {new Date(r.updatedAt).toLocaleString("pt-BR")}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <Link href={`/fichas/${r.id}`} className="btn-secondary btn-sm">{r.status === "rascunho" ? "Continuar" : "Editar"}</Link>
                <Link href={`/fichas/${r.id}/sessao`} className="btn-secondary btn-sm">Sessão</Link>
                <button type="button" className="btn-secondary btn-sm" onClick={async () => { const x = await apiFetch<{ id: string }>(`/api/sheets/${r.id}/duplicate`, { method: "POST" }); router.push(`/fichas/${x.id}`); }}>Duplicar</button>
                <a className="btn-ghost btn-sm" href={`/api/sheets/${r.id}/export?format=json`}>JSON</a>
                <button type="button" className="btn-danger btn-sm" onClick={async () => { if (confirm(`Excluir "${r.name}"? Esta ação não pode ser desfeita.`)) { await apiFetch(`/api/sheets/${r.id}`, { method: "DELETE" }); load(); } }}>Excluir</button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
