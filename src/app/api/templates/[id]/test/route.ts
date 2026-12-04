import { prisma } from "@/lib/db";
import { api, json, notFound, HttpError } from "@/lib/http";
import { readStored, fileExists } from "@/lib/storage";
import { renderWithTemplate, type MappingEntry } from "@/lib/pdf/render";
import { sampleDoc } from "@/lib/sample";
import { computeSheet } from "@/rules";
import { mappableKeys } from "@/lib/templates";
import type { SheetKind } from "@/rules/doc";

export const runtime = "nodejs";
type Ctx = { params: Promise<{ id: string }> };

/** Exporta uma ficha de exemplo com o modelo. ?format=pdf devolve o PDF; sem formato, devolve o relatório. */
export const GET = api<Ctx>(async (req, user, { params }) => {
  const { id } = await params;
  const t = await prisma.sheetTemplate.findFirst({ where: { id, userId: user.id } });
  if (!t) notFound("Modelo");
  if (!(await fileExists(t.filePath))) throw new HttpError(410, "Arquivo do modelo ausente.");
  const doc = sampleDoc(t.sheetKind as SheetKind);
  const c = computeSheet(doc);
  const r = await renderWithTemplate(doc, c, { books: [], template: { name: t.name, revision: t.revision } }, { mode: t.mode as "preenchivel" | "estatico", bytes: new Uint8Array(await readStored(t.filePath)), mapping: t.mapping as Record<string, MappingEntry>, name: t.name, revision: t.revision });
  if (new URL(req.url).searchParams.get("format") === "pdf")
    return new Response(r.bytes as BodyInit, { headers: { "content-type": "application/pdf", "content-disposition": "inline; filename=teste-modelo.pdf", "cache-control": "no-store" } });
  const mapping = t.mapping as Record<string, unknown>;
  const keys = mappableKeys(t.sheetKind as SheetKind);
  const groups = ["Identificação", "Atributos", "Perícias", "Combate", "Status", "Estatísticas", "Textos"];
  const checks = [
    { label: "Nome", ok: !!mapping["name"] },
    { label: "Atributos", ok: keys.filter((k) => k.group === "Atributos").every((k) => mapping[k.key]) },
    { label: "Perícias", ok: !keys.some((k) => k.group === "Perícias") || !!mapping["skillsList"] || keys.filter((k) => k.group === "Perícias" && k.essential).every((k) => mapping[k.key]) },
    { label: "Vida", ok: !!(mapping["hp"] || mapping["pv"]) },
    { label: "Textos longos", ok: !!mapping["features"] },
  ];
  const allOk = checks.every((c) => c.ok);
  if (allOk) await prisma.sheetTemplate.update({ where: { id }, data: { validatedAt: new Date() } });
  return json({ checks, unmapped: r.unmapped, overflow: r.overflow, validated: allOk, groups });
});
