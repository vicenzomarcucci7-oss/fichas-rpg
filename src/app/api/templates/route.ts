import { z } from "zod";
import { prisma } from "@/lib/db";
import { api, json, HttpError } from "@/lib/http";
import { isPdf, saveFile, sha256, userPath, fileExists } from "@/lib/storage";
import { inspectPdf } from "@/lib/pdf/render";
import { BUILTIN_TEMPLATES, suggestMapping } from "@/lib/templates";
import { RULE_VERSIONS, SHEET_KINDS, type SheetKind } from "@/rules/doc";

export const runtime = "nodejs";

export const GET = api(async (_req, user) => {
  const templates = await prisma.sheetTemplate.findMany({ where: { userId: user.id }, orderBy: { createdAt: "asc" }, omit: { filePath: true } });
  return json({ templates, builtin: BUILTIN_TEMPLATES });
});

const Meta = z.object({
  name: z.string().trim().min(1).max(160),
  sheetKind: z.enum(["dnd_pc", "dnd_monster", "op_agent", "op_threat"]),
  version: z.string().optional(),
  replaceId: z.string().optional(),
});

/** Cadastra (ou substitui) um modelo de ficha em PDF. Detecta campos preenchíveis e sugere mapeamento. */
export const POST = api(async (req, user) => {
  const fd = await req.formData();
  const file = fd.get("file");
  if (!(file instanceof File)) throw new HttpError(400, "Envie o PDF da ficha em branco.");
  const meta = Meta.parse(Object.fromEntries([...fd.entries()].filter(([k]) => k !== "file")));
  const kind = meta.sheetKind as SheetKind;
  const system = SHEET_KINDS[kind].system;
  const version = meta.version && meta.version in RULE_VERSIONS && RULE_VERSIONS[meta.version as keyof typeof RULE_VERSIONS].system === system ? meta.version : null;
  const buf = Buffer.from(await file.arrayBuffer());
  if (!isPdf(buf)) throw new HttpError(400, "O arquivo não é um PDF válido.");
  const hash = sha256(buf);
  const info = await inspectPdf(new Uint8Array(buf));
  const textFields = info.fields.filter((f) => f.type !== "outro");
  const mode = textFields.length >= 5 ? "preenchivel" : "estatico";
  const rel = userPath(user.id, "templates", hash);
  if (!(await fileExists(rel))) await saveFile(rel, buf);
  const mapping = mode === "preenchivel" ? suggestMapping(kind, textFields) : {};
  if (meta.replaceId) {
    const cur = await prisma.sheetTemplate.findFirst({ where: { id: meta.replaceId, userId: user.id } });
    if (!cur) throw new HttpError(404, "Modelo não encontrado");
    // preserva o mapeamento existente de campos que ainda existem
    const old = cur.mapping as Record<string, { field?: string }>;
    const kept = Object.fromEntries(Object.entries(old).filter(([, m]) => mode === cur.mode && (!m.field || textFields.some((f) => f.name === m.field))));
    const t = await prisma.sheetTemplate.update({ where: { id: cur.id }, data: { filePath: rel, fileHash: hash, pageCount: info.pageCount, pageSizes: info.pageSizes, detectedFields: info.fields, mode, mapping: { ...mapping, ...kept }, revision: { increment: 1 }, validatedAt: null } });
    return json({ template: t });
  }
  const t = await prisma.sheetTemplate.create({
    data: { userId: user.id, name: meta.name, system, sheetKind: kind, version, versionConfirmed: !!version, mode, filePath: rel, fileHash: hash, pageCount: info.pageCount, pageSizes: info.pageSizes, detectedFields: info.fields, mapping },
  });
  return json({ template: t, detected: { mode, fields: info.fields.length, autoMapped: Object.keys(mapping).length } }, 201);
});
