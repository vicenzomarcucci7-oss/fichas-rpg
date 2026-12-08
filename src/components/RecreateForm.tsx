"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { apiFetch } from "@/lib/fetcher";
import { RULE_VERSIONS, SHEET_KINDS, type SheetDoc, type SheetKind } from "@/rules/doc";
import { CR_LIST } from "@/rules/dnd/data";
import { NEX_VALUES } from "@/rules/op/data";
import { Notice } from "./ui";

/** Recriar em outro sistema: copia conceito e traços escolhidos; pede os parâmetros do destino sem converter números. */
export function RecreateForm({ id, doc }: { id: string; doc: SheetDoc }) {
  const router = useRouter();
  const [kind, setKind] = useState<SheetKind>(doc.system === "dnd" ? (doc.kind === "dnd_pc" ? "op_agent" : "op_threat") : doc.kind === "op_agent" ? "dnd_pc" : "dnd_monster");
  const sys = SHEET_KINDS[kind].system;
  const [version, setVersion] = useState(sys === "op" ? "op-1" : "dnd-5e-2024");
  const [level, setLevel] = useState(1);
  const [nex, setNex] = useState(5);
  const [vd, setVd] = useState(20);
  const [cr, setCr] = useState("1");
  const [carry, setCarry] = useState({ name: true, concept: true, appearance: true, notes: false, adaptation: true });
  const [featureIds, setFeatureIds] = useState<string[]>([]);
  const [err, setErr] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    try {
      const body: Record<string, unknown> = { kind, version, carry: { ...carry, featureIds } };
      if (kind === "dnd_pc") body.level = level;
      if (kind === "op_agent") body.nex = nex;
      if (kind === "op_threat") body.vd = vd;
      if (kind === "dnd_monster") body.cr = cr;
      const r = await apiFetch<{ id: string }>(`/api/sheets/${id}/recreate`, { method: "POST", json: body });
      router.push(`/fichas/${r.id}`);
    } catch (e) { setErr((e as Error).message); }
  }

  return (
    <form onSubmit={submit} className="card mx-auto max-w-3xl space-y-4" data-system={SHEET_KINDS[kind].system}>
      <p className="text-sm text-stone-700">Cria uma ficha nova e independente. A original <strong>“{doc.name}”</strong> não muda. Nível, NEX, VD ou ND são definidos por você — não há conversão numérica automática.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <div><label className="label" htmlFor="r-kind">Novo tipo de ficha</label>
          <select id="r-kind" className="input" value={kind} onChange={(e) => { const k = e.target.value as SheetKind; setKind(k); setVersion(SHEET_KINDS[k].system === "op" ? "op-1" : "dnd-5e-2024"); }}>
            {(Object.keys(SHEET_KINDS) as SheetKind[]).map((k) => <option key={k} value={k}>{SHEET_KINDS[k].label}</option>)}</select></div>
        <div><label className="label" htmlFor="r-ver">Versão</label>
          <select id="r-ver" className="input" value={version} onChange={(e) => setVersion(e.target.value)}>
            {Object.entries(RULE_VERSIONS).filter(([, v]) => v.system === sys).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select></div>
        {kind === "dnd_pc" && <div><label className="label" htmlFor="r-lvl">Nível</label><input id="r-lvl" type="number" min={1} max={20} className="input" value={level} onChange={(e) => setLevel(Number(e.target.value) || 1)} /></div>}
        {kind === "op_agent" && <div><label className="label" htmlFor="r-nex">NEX</label><select id="r-nex" className="input" value={nex} onChange={(e) => setNex(Number(e.target.value))}>{NEX_VALUES.map((n) => <option key={n} value={n}>{n}%</option>)}</select></div>}
        {kind === "op_threat" && <div><label className="label" htmlFor="r-vd">VD</label><input id="r-vd" type="number" min={5} max={400} step={5} className="input" value={vd} onChange={(e) => setVd(Number(e.target.value) || 20)} /></div>}
        {kind === "dnd_monster" && <div><label className="label" htmlFor="r-cr">ND</label><select id="r-cr" className="input" value={cr} onChange={(e) => setCr(e.target.value)}>{CR_LIST.map((x) => <option key={x}>{x}</option>)}</select></div>}
      </div>
      <fieldset><legend className="label">Copiar da ficha original</legend>
        {([["name", "Nome"], ["concept", "Conceito"], ["appearance", "Aparência"], ["notes", "Anotações"], ["adaptation", "Referência adaptada"]] as const).map(([k, l]) => (
          <label key={k} className="flex min-h-9 items-center gap-2 text-sm"><input type="checkbox" className="h-5 w-5" checked={carry[k]} onChange={(e) => setCarry({ ...carry, [k]: e.target.checked })} /> {l}</label>
        ))}
      </fieldset>
      {doc.features.length > 0 && (
        <fieldset><legend className="label">Traços escolhidos (entram como narrativa; a mecânica é revista no novo sistema)</legend>
          {doc.features.map((f) => <label key={f.id} className="flex min-h-9 items-center gap-2 text-sm"><input type="checkbox" className="h-5 w-5" checked={featureIds.includes(f.id)} onChange={(e) => setFeatureIds(e.target.checked ? [...featureIds, f.id] : featureIds.filter((x) => x !== f.id))} /> {f.name}</label>)}
        </fieldset>
      )}
      {err && <Notice kind="error">{err}</Notice>}
      <button className="btn-primary">Criar ficha independente</button>
    </form>
  );
}
