import { z } from "zod";
import { prisma } from "@/lib/db";
import { api, json, HttpError } from "@/lib/http";
import { RULE_VERSIONS } from "@/rules/doc";

export const PresetBody = z.object({
  name: z.string().trim().min(1, "Dê um nome à mesa").max(120),
  system: z.enum(["dnd", "op"]),
  version: z.string().refine((v) => v in RULE_VERSIONS, "Versão inválida"),
  templates: z.record(z.string(), z.string()).default({}),
  bookIds: z.array(z.string()).default([]),
  houseRules: z.object({
    hpMethod: z.enum(["media", "rolado"]).optional(),
    aiRules: z.enum(["livros", "casa"]).optional(),
    variants: z.record(z.string(), z.boolean()).optional(),
    conflicts: z.record(z.string(), z.object({ bookId: z.string(), title: z.string() })).optional(),
  }).default({}),
  isDefault: z.boolean().default(false),
});

export async function checkOwnership(userId: string, body: z.infer<typeof PresetBody>) {
  const n = await prisma.book.count({ where: { userId, id: { in: body.bookIds }, system: body.system } });
  if (n !== body.bookIds.length) throw new HttpError(400, "Há livros inválidos ou de outro sistema na seleção.");
  for (const [kind, tid] of Object.entries(body.templates)) {
    if (tid.startsWith("builtin:")) continue;
    const t = await prisma.sheetTemplate.findFirst({ where: { id: tid, userId, sheetKind: kind } });
    if (!t) throw new HttpError(400, `Modelo inválido para ${kind}.`);
  }
}

export const GET = api(async (_req, user) => {
  const presets = await prisma.tablePreset.findMany({ where: { userId: user.id }, orderBy: [{ system: "asc" }, { name: "asc" }] });
  return json({ presets });
});

export const POST = api(async (req, user) => {
  const body = PresetBody.parse(await req.json());
  await checkOwnership(user.id, body);
  if (body.isDefault) await prisma.tablePreset.updateMany({ where: { userId: user.id, system: body.system }, data: { isDefault: false } });
  const preset = await prisma.tablePreset.create({ data: { ...body, userId: user.id } });
  return json({ preset }, 201);
});
