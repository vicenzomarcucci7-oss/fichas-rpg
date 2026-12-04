/** Esquemas das respostas estruturadas da IA (validados com Zod no servidor). */
import { z } from "zod";

const N = <T extends z.ZodTypeAny>(t: T) => t.nullable();

export const AiFeatureSchema = z.object({
  name: z.string().min(1).max(160),
  text: z.string().max(4000),
  category: z.enum(["habilidade", "magia", "ritual", "acao", "reacao", "acao_bonus", "acao_lendaria", "traco", "poder", "equipamento"]),
  homebrew: z.boolean(),
  cost: N(z.string().max(200)),
  duration: N(z.string().max(200)),
  limits: N(z.string().max(300)),
  recovery: N(z.string().max(200)),
  sourceIds: z.array(z.string()).max(6),
});
export type AiFeature = z.infer<typeof AiFeatureSchema>;

const Ab6 = z.object({ str: z.number().int(), dex: z.number().int(), con: z.number().int(), int: z.number().int(), wis: z.number().int(), cha: z.number().int() });
const Op5 = z.object({ agi: z.number().int(), for: z.number().int(), int: z.number().int(), pre: z.number().int(), vig: z.number().int() });

export const AiBuildSchemas = {
  dnd_pc: z.object({
    level: N(z.number().int()),
    speciesId: N(z.string()),
    classId: N(z.string()),
    subclass: N(z.string()),
    backgroundId: N(z.string()),
    baseAbilities: N(Ab6),
    originBonuses: N(z.object({ str: N(z.number().int()), dex: N(z.number().int()), con: N(z.number().int()), int: N(z.number().int()), wis: N(z.number().int()), cha: N(z.number().int()) })),
    skillChoices: N(z.array(z.string())),
    weapons: N(z.array(z.string())),
    armorId: N(z.string()),
    shield: N(z.boolean()),
    equipment: N(z.string()),
    alignment: N(z.string()),
  }),
  dnd_monster: z.object({
    targetCR: N(z.string()),
    size: N(z.string()),
    creatureType: N(z.string()),
    alignment: N(z.string()),
    abilities: N(Ab6),
    saves: N(z.array(z.string())),
    skills: N(z.array(z.string())),
    speed: N(z.string()),
    senses: N(z.string()),
    languages: N(z.string()),
    defenses: N(z.string()),
    isBoss: N(z.boolean()),
    legendaryPerRound: N(z.number().int()),
  }),
  op_agent: z.object({
    nex: N(z.number().int()),
    classId: N(z.string()),
    originId: N(z.string()),
    trilha: N(z.string()),
    attributes: N(Op5),
    lutaOuPontaria: N(z.string()),
    fortOuRefl: N(z.string()),
    trainedSkills: N(z.array(z.string())),
    protection: N(z.enum(["nenhuma", "leve", "pesada"])),
    attacks: N(z.array(z.object({ name: z.string(), skill: z.enum(["luta", "pontaria"]), damage: z.string(), critical: z.string(), range: z.string() }))),
    equipment: N(z.string()),
  }),
  op_threat: z.object({
    threatType: N(z.enum(["criatura", "humano"])),
    vd: N(z.number().int()),
    element: N(z.enum(["", "sangue", "morte", "conhecimento", "energia", "medo"])),
    size: N(z.string()),
    attributes: N(Op5),
    speed: N(z.string()),
    senses: N(z.string()),
    resistances: N(z.string()),
    vulnerabilities: N(z.string()),
    presenceEnabled: N(z.boolean()),
    enigma: N(z.string()),
  }),
};

export const AdaptationNoteSchema = z.object({ trait: z.string(), result: z.string(), kind: z.enum(["mecanica", "narrativa"]), homebrew: z.boolean() });

export function generateSchema(kind: keyof typeof AiBuildSchemas) {
  return z.object({
    needsClarification: N(z.string()),
    summary: z.string(),
    name: N(z.string()),
    concept: N(z.string()),
    appearance: N(z.string()),
    isRealPerson: z.boolean(),
    build: AiBuildSchemas[kind],
    features: z.array(AiFeatureSchema).max(16),
    adaptation: z.array(AdaptationNoteSchema).max(12),
    conflicts: z.array(z.object({ topic: z.string(), sourceIds: z.array(z.string()) })).max(4),
  });
}
export type GenerateResult = z.infer<ReturnType<typeof generateSchema>>;

export const SuggestSchema = z.object({
  summary: z.string(),
  features: z.array(AiFeatureSchema).max(8),
  adaptation: z.array(AdaptationNoteSchema).max(8),
});
export type SuggestResult = z.infer<typeof SuggestSchema>;

export const ReviewSchema = z.object({
  summary: z.string(),
  feature: AiFeatureSchema,
  problems: z.array(z.string()).max(8),
});
export type ReviewResult = z.infer<typeof ReviewSchema>;

/** JSON Schema para "structured outputs": todo objeto fechado e todas as chaves obrigatórias. */
export function toStrictJsonSchema(schema: z.ZodTypeAny): Record<string, unknown> {
  const js = z.toJSONSchema(schema, { target: "draft-2020-12" }) as Record<string, unknown>;
  const walk = (n: unknown): unknown => {
    if (Array.isArray(n)) return n.map(walk);
    if (n && typeof n === "object") {
      const o = { ...(n as Record<string, unknown>) };
      delete o.$schema;
      for (const k of ["minLength", "maxLength", "maxItems", "minimum", "maximum", "exclusiveMinimum", "exclusiveMaximum", "pattern", "format"]) delete o[k];
      if (o.type === "object" && o.properties) {
        o.additionalProperties = false;
        o.required = Object.keys(o.properties as object);
      }
      for (const k of Object.keys(o)) o[k] = walk(o[k]);
      return o;
    }
    return n;
  };
  return walk(js) as Record<string, unknown>;
}
