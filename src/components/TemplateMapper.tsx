"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { apiFetch } from "@/lib/fetcher";
import { RULE_VERSIONS, SHEET_KINDS, type SheetKind } from "@/rules/doc";
import { Notice, SystemBadge } from "./ui";

type Entry = { field?: string; page?: number; x?: number; y?: number; w?: number; h?: number; size?: number };
type Key = { key: string; label: string; type: "texto" | "caixa" | "longo"; group: string; essential?: boolean };
type Tpl = { id: string; name: string; system: string; sheetKind: SheetKind; mode: "preenchivel" | "estatico"; version: string | null; versionConfirmed: boolean; revision: number; validatedAt: string | null; pageCount: number; pageSizes: { w: number; h: number }[]; detectedFields: { name: string; type: string; page: number }[]; mapping: Record<string, Entry> };
type TestResult = { checks: { label: string; ok: boolean }[]; unmapped: string[]; overflow: string[]; validated: boolean };

/** Configuração do modelo de ficha sem código: campos do PDF preenchível ou áreas do PDF estático. */
export function TemplateMapper({ id }: { id: string }) {
  const [tpl, setTpl] = useState<Tpl | null>(null);
  const [keys, setKeys] = useState<Key[]>([]);
  const [mapping, setMapping] = useState<Record<string, Entry>>({});
  const [dirty, setDirty] = useState(false);
  const [msg, setMsg] = useState<{ kind: "ok" | "error" | "info" | "warn"; text: string } | null>(null);
  const [test, setTest] = useState<TestResult | null>(null);
  const [selected, setSelected] = useState<string>("name");
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState("");

  const load = useCallback(async () => {
    const r = await apiFetch<{ template: Tpl; keys: Key[] }>(`/api/templates/${id}`);
    setTpl(r.template);
    setKeys(r.keys);
    setMapping(r.template.mapping ?? {});
    setDirty(false);
  }, [id]);
  useEffect(() => { load(); }, [load]);

  async function save(extra: Partial<Pick<Tpl, "version" | "versionConfirmed" | "name">> = {}) {
    try {
      await apiFetch(`/api/templates/${id}`, { method: "PUT", json: { mapping, ...extra } });
      setMsg({ kind: "ok", text: "Mapeamento salvo. Valide exportando a ficha de amostra." });
      await load();
    } catch (e) { setMsg({ kind: "error", text: (e as Error).message }); }
  }
  async function runTest() {
    if (dirty) await save();
    const r = await apiFetch<TestResult>(`/api/templates/${id}/test`);
    setTest(r);
    window.open(`/api/templates/${id}/test?format=pdf`, "_blank");
    load();
  }

  const unmapped = useMemo(() => keys.filter((k) => !mapping[k.key]), [keys, mapping]);
  if (!tpl) return <p className="p-6">Carregando…</p>;
  const groups = [...new Set(keys.map((k) => k.group))];
  const setEntry = (k: string, e: Entry | null) => { setMapping((m) => { const n = { ...m }; if (e) n[k] = e; else delete n[k]; return n; }); setDirty(true); };

  return (
    <div className="mx-auto max-w-7xl space-y-4 px-4 py-6">
      <p className="text-sm"><Link className="underline" href="/biblioteca">← Livros e modelos</Link></p>
      <div className="flex flex-wrap items-center gap-2"><SystemBadge system={tpl.system} /><h1 className="h1 text-2xl">{tpl.name}</h1></div>
      <p className="text-sm text-stone-700">{SHEET_KINDS[tpl.sheetKind].label} · {tpl.mode === "preenchivel" ? `PDF preenchível (${tpl.detectedFields.length} campos detectados)` : "PDF estático: desenhe a área de cada campo"} · revisão {tpl.revision} · {tpl.pageCount} página(s)</p>

      <div className="card flex flex-wrap items-end gap-3">
        <div><label className="label" htmlFor="tv">Versão das regras desta ficha</label>
          <select id="tv" className="input" value={tpl.version ?? ""} onChange={(e) => setTpl({ ...tpl, version: e.target.value || null })}>
            <option value="">Não confirmada</option>
            {Object.entries(RULE_VERSIONS).filter(([, v]) => v.system === tpl.system).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select></div>
        <button type="button" className="btn-secondary" disabled={!tpl.version} onClick={() => save({ version: tpl.version, versionConfirmed: true })}>Confirmar versão</button>
        <span className="text-sm">{tpl.versionConfirmed ? "Versão confirmada." : "Versão ainda não confirmada: a ficha funciona, mas confirme se souber."}</span>
      </div>

      {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-primary" onClick={() => save()} disabled={!dirty}>Salvar mapeamento</button>
        <button type="button" className="btn-secondary" onClick={runTest}>Validar: exportar ficha de amostra</button>
        <span className={`self-center text-sm ${tpl.validatedAt ? "text-emerald-800" : "text-amber-800"}`}>{tpl.validatedAt ? `Validado em ${new Date(tpl.validatedAt).toLocaleString("pt-BR")}` : "Ainda não validado nesta revisão"}</span>
      </div>
      {test && (
        <div className="card text-sm" data-testid="test-result">
          <p className="font-semibold">Resultado da validação (amostra com nome, atributos, perícias, PV e textos longos com acentos)</p>
          <ul className="mt-1 flex flex-wrap gap-3">{test.checks.map((c) => <li key={c.label} className={c.ok ? "text-emerald-800" : "text-red-800"}>{c.ok ? "✔" : "✘"} {c.label}</li>)}</ul>
          {test.overflow.length > 0 && <p className="mt-1">Texto que não coube e foi para a página complementar: {test.overflow.join(", ")}</p>}
          <p className="mt-1">Confira visualmente o PDF aberto em outra aba.</p>
        </div>
      )}

      <div className="card">
        <p className="text-sm font-semibold">Campos sem mapeamento ({unmapped.length})</p>
        <p className="text-xs text-stone-600">Campos não mapeados não se perdem: aparecem na página complementar do PDF.</p>
        <p className="mt-1 text-xs text-stone-700">{unmapped.map((k) => k.label).join(" · ") || "Todos mapeados."}</p>
      </div>

      {tpl.mode === "preenchivel" ? (
        <div className="card space-y-4">
          <div><label className="label" htmlFor="flt">Filtrar</label><input id="flt" className="input sm:w-80" value={filter} onChange={(e) => setFilter(e.target.value)} /></div>
          {groups.map((g) => {
            const list = keys.filter((k) => k.group === g && (!filter || k.label.toLowerCase().includes(filter.toLowerCase())));
            if (!list.length) return null;
            return (
              <fieldset key={g}><legend className="text-base font-bold">{g}</legend>
                <div className="grid gap-2 md:grid-cols-2">
                  {list.map((k) => (
                    <div key={k.key} className="flex items-center gap-2">
                      <label htmlFor={`m-${k.key}`} className="w-48 shrink-0 text-sm">{k.label}{k.essential && <span className="text-red-700" aria-label="essencial"> *</span>}</label>
                      <select id={`m-${k.key}`} className={`input ${mapping[k.key] ? "" : "border-amber-400"}`} value={mapping[k.key]?.field ?? ""} onChange={(e) => setEntry(k.key, e.target.value ? { field: e.target.value } : null)}>
                        <option value="">— não mapeado —</option>
                        {tpl.detectedFields.filter((f) => (k.type === "caixa" ? f.type === "checkbox" : f.type !== "checkbox")).map((f) => <option key={f.name} value={f.name}>{f.name} (p. {f.page})</option>)}
                      </select>
                    </div>
                  ))}
                </div>
              </fieldset>
            );
          })}
        </div>
      ) : (
        <StaticMapper tpl={tpl} keys={keys} mapping={mapping} setEntry={setEntry} selected={selected} setSelected={setSelected} page={page} setPage={setPage} />
      )}
    </div>
  );
}

function StaticMapper({ tpl, keys, mapping, setEntry, selected, setSelected, page, setPage }: { tpl: Tpl; keys: Key[]; mapping: Record<string, Entry>; setEntry: (k: string, e: Entry | null) => void; selected: string; setSelected: (k: string) => void; page: number; setPage: (p: number) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [scale, setScale] = useState(1);
  const [drag, setDrag] = useState<{ x0: number; y0: number; x1: number; y1: number } | null>(null);
  const [renderErr, setRenderErr] = useState("");
  const size = tpl.pageSizes[page - 1] ?? { w: 595, h: 842 };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const pdfjs = await import("pdfjs-dist");
        pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
        const pdf = await pdfjs.getDocument({ url: `/api/templates/${tpl.id}/file`, withCredentials: true }).promise;
        const p = await pdf.getPage(page);
        const width = Math.min(800, (canvas.current?.parentElement?.clientWidth ?? 800) - 4);
        const vp1 = p.getViewport({ scale: 1 });
        const s = width / vp1.width;
        const vp = p.getViewport({ scale: s });
        const cv = canvas.current;
        if (!cv || cancelled) return;
        cv.width = vp.width;
        cv.height = vp.height;
        await p.render({ canvasContext: cv.getContext("2d")!, viewport: vp, canvas: cv } as Parameters<typeof p.render>[0]).promise;
        setScale(s);
      } catch (e) { setRenderErr(`Não foi possível desenhar a página: ${(e as Error).message}. Use os campos numéricos.`); }
    })();
    return () => { cancelled = true; };
  }, [tpl.id, page]);

  const pt = (e: React.PointerEvent) => { const r = (e.currentTarget as HTMLElement).getBoundingClientRect(); return { x: (e.clientX - r.left) / scale, y: (e.clientY - r.top) / scale }; };
  const cur = mapping[selected];
  const selKey = keys.find((k) => k.key === selected);
  const num = (k: keyof Entry, v: string) => setEntry(selected, { page, x: 0, y: 0, w: 100, h: 14, size: 9, ...cur, [k]: Number(v) });

  return (
    <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
      <div className="card space-y-3">
        <div><label className="label" htmlFor="sel-key">Campo da ficha</label>
          <select id="sel-key" className="input" value={selected} onChange={(e) => setSelected(e.target.value)}>
            {keys.map((k) => <option key={k.key} value={k.key}>{mapping[k.key] ? "✔ " : "○ "}{k.group}: {k.label}</option>)}</select></div>
        <p className="text-xs text-stone-600">Arraste sobre a página para definir a área de “{selKey?.label}”. Coordenadas em pontos a partir do canto superior esquerdo.</p>
        <div className="grid grid-cols-3 gap-2">
          {(["x", "y", "w", "h", "size"] as const).map((k) => (
            <div key={k}><label className="label text-xs" htmlFor={`n-${k}`}>{{ x: "X", y: "Y", w: "Largura", h: "Altura", size: "Fonte" }[k]}</label>
              <input id={`n-${k}`} type="number" className="input" value={cur?.[k] ?? ""} onChange={(e) => num(k, e.target.value)} /></div>
          ))}
          <div><label className="label text-xs" htmlFor="n-page">Página</label><input id="n-page" type="number" min={1} max={tpl.pageCount} className="input" value={cur?.page ?? page} onChange={(e) => num("page", e.target.value)} /></div>
        </div>
        {cur && <button type="button" className="btn-danger btn-sm" onClick={() => setEntry(selected, null)}>Remover área</button>}
      </div>
      <div className="card overflow-x-auto">
        <div className="mb-2 flex items-center gap-2">
          <button type="button" className="btn-secondary btn-sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>← Página</button>
          <span className="text-sm">Página {page} de {tpl.pageCount}</span>
          <button type="button" className="btn-secondary btn-sm" disabled={page >= tpl.pageCount} onClick={() => setPage(page + 1)}>Página →</button>
        </div>
        {renderErr && <Notice kind="warn">{renderErr}</Notice>}
        <div className="relative inline-block touch-none select-none" style={{ width: size.w * scale, height: size.h * scale }}
          onPointerDown={(e) => { const p = pt(e); setDrag({ x0: p.x, y0: p.y, x1: p.x, y1: p.y }); (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); }}
          onPointerMove={(e) => { if (drag) { const p = pt(e); setDrag({ ...drag, x1: p.x, y1: p.y }); } }}
          onPointerUp={() => {
            if (!drag) return;
            const x = Math.min(drag.x0, drag.x1), y = Math.min(drag.y0, drag.y1), w = Math.abs(drag.x1 - drag.x0), h = Math.abs(drag.y1 - drag.y0);
            if (w > 4 && h > 4) setEntry(selected, { page, x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h), size: cur?.size ?? (selKey?.type === "longo" ? 8 : 10) });
            setDrag(null);
          }}>
          <canvas ref={canvas} className="absolute inset-0" aria-label={`Página ${page} do modelo`} />
          {Object.entries(mapping).filter(([, e]) => (e.page ?? 1) === page && e.x !== undefined).map(([k, e]) => (
            <div key={k} title={keys.find((x) => x.key === k)?.label} className={`absolute border-2 ${k === selected ? "border-cobre-500 bg-cobre-400/25" : "border-sky-600 bg-sky-400/15"}`} style={{ left: e.x! * scale, top: e.y! * scale, width: (e.w ?? 80) * scale, height: (e.h ?? 12) * scale }}>
              <span className="pointer-events-none absolute -top-4 left-0 whitespace-nowrap bg-superficie/90 px-0.5 text-[10px]">{keys.find((x) => x.key === k)?.label}</span>
            </div>
          ))}
          {drag && <div className="absolute border-2 border-dashed border-cobre-600" style={{ left: Math.min(drag.x0, drag.x1) * scale, top: Math.min(drag.y0, drag.y1) * scale, width: Math.abs(drag.x1 - drag.x0) * scale, height: Math.abs(drag.y1 - drag.y0) * scale }} />}
        </div>
      </div>
    </div>
  );
}
