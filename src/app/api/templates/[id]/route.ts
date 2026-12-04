import { z } from "zod";
import { prisma } from "@/lib/db";
import { api, json, notFound } from "@/lib/http";
import { removeFile } from "@/lib/storage";
import { mappableKeys } from "@/lib/templates";
import { RULE_VERSIONS, type SheetKind } from "@/rules/doc";

type Ctx = { params: Promise<{ id: string }> };

export const GET = api<Ctx>(async (_req, user, { params }) => {
  const { id } = await params;
  const t = await prisma.sheetTemplate.findFirst({ where: { id, userId: user.id }, omit: { filePath: true } });
  if (!t) notFound("Modelo");
  const keys = mappableKeys(t.sheetKind as SheetKind);
  const mapping = t.mapping as Record<string, unknown>;
  return json({ template: t, keys, unmapped: keys.filter((k) => !mapping[k.key]).map((k) => k.key) });
});

const Entry = z.object({ field: z.string().optional(), page: z.number().int().min(1).optional(), x: z.number().optional(), y: z.number().optional(), w: z.number().positive().optional(), h: z.number().positive().optional(), size: z.number().min(4).max(30).optional() });
const Body = z.object({
  name: z.string().min(1).max(160).optional(),
  version: z.string().nullable().optional(),
  versionConfirmed: z.boolean().optional(),
  mapping: z.record(z.string(), Entry).optional(),
});

export const PUT = api<Ctx>(async (req, user, { params }) => {
  const { id } = await params;
  const t = await prisma.sheetTemplate.findFirst({ where: { id, userId: user.id } });
  if (!t) notFound("Modelo");
  const body = Body.parse(await req.json());
  if (body.version && !(body.version in RULE_VERSIONS)) throw new Error("Versão inválida");
  const changedMapping = body.mapping && JSON.stringify(body.mapping) !== JSON.stringify(t.mapping);
  const updated = await prisma.sheetTemplate.update({
    where: { id },
    data: { name: body.name, version: body.version === undefined ? undefined : body.version, versionConfirmed: body.versionConfirmed, mapping: body.mapping, ...(changedMapping ? { revision: { increment: 1 }, validatedAt: null } : {}) },
    omit: { filePath: true },
  });
  return json({ template: updated });
});

export const DELETE = api<Ctx>(async (_req, user, { params }) => {
  const { id } = await params;
  const t = await prisma.sheetTemplate.findFirst({ where: { id, userId: user.id } });
  if (!t) notFound("Modelo");
  await prisma.sheetTemplate.delete({ where: { id } });
  if (!(await prisma.sheetTemplate.count({ where: { filePath: t.filePath } }))) await removeFile(t.filePath);
  return json({ ok: true });
});
