import { z } from "zod";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { api, json, HttpError } from "@/lib/http";
import { buildSources, sheetSummary, type HouseRules } from "@/lib/sheets";
import { KindSchema, newDoc, RULE_VERSIONS, SHEET_KINDS, type SheetDoc } from "@/rules/doc";
import { crForParty } from "@/rules/dnd/monster";

export const GET = api(async (req, user) => {
  const u = new URL(req.url);
  const q = u.searchParams.get("q")?.trim();
  const system = u.searchParams.get("system") || undefined;
  const kind = u.searchParams.get("kind") || undefined;
  const status = u.searchParams.get("status") || undefined;
  const rows = await prisma.sheet.findMany({
    where: { userId: user.id, ...(system ? { system } : {}), ...(kind ? { kind } : {}), ...(status ? { status } : {}), ...(q ? { name: { contains: q, mode: Prisma.QueryMode.insensitive } } : {}) },
    orderBy: { updatedAt: "desc" },
    take: 200,
  });
  return json({ sheets: rows.map(sheetSummary) });
});

const Create = z.object({
  kind: KindSchema,
  version: z.string().refine((v) => v in RULE_VERSIONS, "Versão inválida"),
  name: z.string().max(200).default(""),
  presetId: z.string().nullable().optional(),
  bookIds: z.array(z.string()).optional(),
  templateId: z.string().nullable().optional(),
  aiRulesMode: z.enum(["livros", "casa"]).optional(),
  request: z.string().max(4000).optional(),
  reference: z.string().max(200).nullable().optional(),
  params: z.object({
    level: z.number().int().min(1).max(20).nullable().optional(),
    nex: z.number().int().min(5).max(99).nullable().optional(),
    vd: z.number().int().min(5).max(400).nullable().optional(),
    cr: z.string().nullable().optional(),
    party: z.object({ size: z.number().int().min(1).max(10), level: z.number().int().min(1).max(20) }).nullable().optional(),
    element: z.string().nullable().optional(),
    threatType: z.enum(["criatura", "humano"]).nullable().optional(),
  }).default({}),
});

export const POST = api(async (req, user) => {
  const b = Create.parse(await req.json());
  const system = SHEET_KINDS[b.kind].system;
  if (RULE_VERSIONS[b.version as keyof typeof RULE_VERSIONS].system !== system) throw new HttpError(400, "Versão incompatível com o tipo de ficha.");
  const sources = await buildSources(user.id, b.kind, { presetId: b.presetId, bookIds: b.bookIds, templateId: b.templateId });
  const preset = sources.presetId ? await prisma.tablePreset.findUnique({ where: { id: sources.presetId } }) : null;
  const house = (preset?.houseRules ?? {}) as HouseRules;
  const doc = newDoc(b.kind, b.version as SheetDoc["version"], b.name || b.reference || "");
  doc.concept = b.request ?? "";
  doc.aiRulesMode = b.aiRulesMode ?? house.aiRules ?? "livros";
  doc.houseVariants = house.variants ?? {};
  if (b.reference) doc.adaptation = { reference: b.reference, isRealPerson: false, notes: [] };
  const p = b.params;
  if (doc.kind === "dnd_pc") {
    if (p.level) doc.build.level = p.level;
    if (house.hpMethod) doc.build.hpMethod = house.hpMethod;
  }
  if (doc.kind === "op_agent" && p.nex) doc.build.nex = p.nex;
  if (doc.kind === "op_threat") {
    if (p.vd) doc.build.vd = p.vd;
    if (p.element && ["sangue", "morte", "conhecimento", "energia", "medo"].includes(p.element)) doc.build.element = p.element as typeof doc.build.element;
    if (p.threatType) doc.build.threatType = p.threatType;
    if (doc.build.threatType === "criatura") doc.build.presence = { enabled: true };
  }
  if (doc.kind === "dnd_monster") {
    if (p.party) {
      doc.build.mode = "grupo";
      doc.build.party = { size: p.party.size, level: p.party.level, difficulty: "alta" };
      doc.build.isBoss = true;
      doc.build.targetCR = crForParty(p.party.size, p.party.level, "alta").cr;
    } else if (p.cr) doc.build.targetCR = p.cr;
  }
  const sheet = await prisma.sheet.create({ data: { userId: user.id, name: doc.name || "Rascunho sem nome", system, version: b.version, kind: b.kind, doc, sources, sessionState: {} } });
  return json({ id: sheet.id }, 201);
});
