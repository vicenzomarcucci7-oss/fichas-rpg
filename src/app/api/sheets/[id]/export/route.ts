import { api, json } from "@/lib/http";
import { exportPdf, getOwnedSheet, parseSheet } from "@/lib/sheets";
import { computeSheet } from "@/rules";
import type { ExportFile } from "@/rules/doc";

export const runtime = "nodejs";

function fileName(name: string, ext: string) {
  return (name || "ficha").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-zA-Z0-9-_]+/g, "-").slice(0, 60) + "." + ext;
}

export const GET = api<{ params: Promise<{ id: string }> }>(async (req, user, { params }) => {
  const { id } = await params;
  const s = await getOwnedSheet(user.id, id);
  const p = parseSheet(s);
  const u = new URL(req.url);
  const format = u.searchParams.get("format") ?? "pdf";
  if (format === "json") {
    const c = computeSheet(p.doc);
    const out: ExportFile = {
      format: "fichas-rpg", formatVersion: 1, exportedAt: new Date().toISOString(),
      sheet: { name: s.name, system: p.doc.system, version: p.doc.version, kind: p.doc.kind, status: s.status as "rascunho" | "completa", doc: p.doc, sessionState: p.session, sources: p.sources,
        computedSnapshot: Object.fromEntries(Object.entries(c.fields).map(([k, f]) => [k, f.value])) },
    };
    return new Response(JSON.stringify(out, null, 2), { headers: { "content-type": "application/json; charset=utf-8", "content-disposition": `attachment; filename="${fileName(s.name, "json")}"` } });
  }
  const mode = u.searchParams.get("mode") === "eco" ? "eco" : "cor";
  const r = await exportPdf(user.id, p.doc, p.sources, mode);
  if (u.searchParams.get("report") === "1") return json(r.info);
  return new Response(r.bytes as BodyInit, {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `${u.searchParams.get("download") ? "attachment" : "inline"}; filename="${fileName(s.name + (mode === "eco" ? "-economica" : ""), "pdf")}"`,
      "x-template": encodeURIComponent(r.info.template),
      "cache-control": "private, no-store",
    },
  });
});
