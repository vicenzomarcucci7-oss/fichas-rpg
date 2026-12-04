import { z } from "zod";
import { prisma } from "@/lib/db";
import { api, json, HttpError } from "@/lib/http";
import { buildSources, getOwnedSheet, parseSheet, defaultPreset, type HouseRules } from "@/lib/sheets";
import { KindSchema, newDoc, RULE_VERSIONS, SHEET_KINDS, uid, type SheetDoc } from "@/rules/doc";

const Body = z.object({
  kind: KindSchema,
  version: z.string().refine((v) => v in RULE_VERSIONS),
  level: z.number().int().min(1).max(20).optional(),
  nex: z.number().int().min(5).max(99).optional(),
  vd: z.number().int().min(5).max(400).optional(),
  cr: z.string().optional(),
  carry: z.object({ name: z.boolean().default(true), concept: z.boolean().default(true), appearance: z.boolean().default(true), notes: z.boolean().default(false), featureIds: z.array(z.string()).default([]), adaptation: z.boolean().default(true) }),
});

/** Recria a ficha em outro sistema/tipo: cópia independente, sem conversão numérica automática. */
export const POST = api<{ params: Promise<{ id: string }> }>(async (req, user, { params }) => {
  const { id } = await params;
  const s = await getOwnedSheet(user.id, id);
  const src = parseSheet(s).doc;
  const b = Body.parse(await req.json());
  const system = SHEET_KINDS[b.kind].system;
  if (RULE_VERSIONS[b.version as keyof typeof RULE_VERSIONS].system !== system) throw new HttpError(400, "Versão incompatível com o tipo de destino.");
  const preset = await defaultPreset(user.id, system, b.version);
  const house = (preset?.houseRules ?? {}) as HouseRules;
  const doc = newDoc(b.kind, b.version as SheetDoc["version"], b.carry.name ? src.name : "");
  if (b.carry.concept) doc.concept = src.concept;
  if (b.carry.appearance) doc.appearance = src.appearance;
  if (b.carry.notes) doc.notes = src.notes;
  doc.aiRulesMode = house.aiRules ?? src.aiRulesMode;
  doc.houseVariants = house.variants ?? {};
  const traits = src.features.filter((f) => b.carry.featureIds.includes(f.id));
  // traços copiados entram como narrativa: as regras do novo sistema decidem a mecânica
  doc.features = traits.map((f) => ({ ...f, id: uid("f"), category: "traco" as const, origin: "manual" as const, locked: false, citation: undefined, text: `${f.text}\n(Traço copiado de "${src.name}" – ${SHEET_KINDS[src.kind].label}. Revise a mecânica no novo sistema.)` }));
  if (b.carry.adaptation && src.adaptation) doc.adaptation = { reference: src.adaptation.reference, isRealPerson: src.adaptation.isRealPerson, notes: [] };
  if (doc.kind === "dnd_pc") doc.build.level = b.level ?? 1;
  if (doc.kind === "op_agent") doc.build.nex = b.nex ?? 5;
  if (doc.kind === "op_threat") doc.build.vd = b.vd ?? 20;
  if (doc.kind === "dnd_monster" && b.cr) doc.build.targetCR = b.cr;
  const sources = await buildSources(user.id, b.kind, { presetId: preset?.id ?? null });
  const sheet = await prisma.sheet.create({ data: { userId: user.id, name: doc.name || "Recriação sem nome", system, version: b.version, kind: b.kind, doc, sources, sessionState: {}, originSheetId: s.id } });
  return json({ id: sheet.id }, 201);
});
