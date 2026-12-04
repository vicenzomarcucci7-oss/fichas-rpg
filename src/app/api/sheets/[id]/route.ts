import { z } from "zod";
import { prisma } from "@/lib/db";
import { api, json, HttpError } from "@/lib/http";
import { getOwnedSheet, parseSheet, buildSources } from "@/lib/sheets";
import { computeSheet } from "@/rules";
import { SessionStateSchema, SheetDocSchema, type SheetKind } from "@/rules/doc";

type Ctx = { params: Promise<{ id: string }> };

export const GET = api<Ctx>(async (_req, user, { params }) => {
  const { id } = await params;
  const s = await getOwnedSheet(user.id, id);
  const p = parseSheet(s);
  return json({ id: s.id, status: s.status, ...p, computed: computeSheet(p.doc), originSheetId: s.originSheetId, updatedAt: s.updatedAt });
});

const Body = z.object({
  doc: z.unknown().optional(),
  sessionState: z.unknown().optional(),
  bookIds: z.array(z.string()).optional(),
  templateId: z.string().optional(),
  status: z.enum(["rascunho", "completa"]).optional(),
});

/** Salvamento com validação final no servidor (Zod + cálculo). */
export const PUT = api<Ctx>(async (req, user, { params }) => {
  const { id } = await params;
  const s = await getOwnedSheet(user.id, id);
  const body = Body.parse(await req.json());
  const data: Record<string, unknown> = {};
  let doc = parseSheet(s).doc;
  if (body.doc !== undefined) {
    doc = SheetDocSchema.parse(body.doc);
    if (doc.kind !== s.kind || doc.version !== s.version) throw new HttpError(400, "Tipo ou versão da ficha não podem ser trocados; use 'Recriar em outro sistema'.");
    data.doc = doc;
    data.name = doc.name || "Rascunho sem nome";
  }
  if (body.sessionState !== undefined) data.sessionState = SessionStateSchema.parse(body.sessionState);
  if (body.bookIds !== undefined || body.templateId !== undefined) {
    const cur = parseSheet(s).sources;
    const next = await buildSources(user.id, s.kind as SheetKind, { presetId: cur.presetId, bookIds: body.bookIds ?? cur.books.map((b) => b.id), templateId: body.templateId ?? cur.template?.id });
    data.sources = next;
  }
  const c = computeSheet(doc);
  const errors = c.issues.filter((i) => i.level === "erro");
  if (body.status === "completa") {
    if (errors.length || c.pending.length) throw new HttpError(422, "A ficha ainda tem pendências ou erros; continue como rascunho.", { errors, pending: c.pending });
    data.status = "completa";
  } else if (body.status) data.status = body.status;
  else if (body.doc !== undefined && s.status === "completa" && (errors.length || c.pending.length)) data.status = "rascunho";
  const updated = await prisma.sheet.update({ where: { id }, data });
  return json({ ok: true, status: updated.status, updatedAt: updated.updatedAt, issues: c.issues, pending: c.pending, sources: updated.sources });
});

export const DELETE = api<Ctx>(async (_req, user, { params }) => {
  const { id } = await params;
  await getOwnedSheet(user.id, id);
  await prisma.sheet.delete({ where: { id } });
  return json({ ok: true });
});
