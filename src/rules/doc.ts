/**
 * Documento da ficha: formato único usado pelo construtor, editor, modo de sessão,
 * exportação PDF e exportação/importação JSON. Validado com Zod no servidor.
 */
import { z } from "zod";

export const SYSTEMS = { dnd: "Dungeons & Dragons", op: "Ordem Paranormal RPG" } as const;
export type SystemId = keyof typeof SYSTEMS;

export const SHEET_KINDS = {
  dnd_pc: { system: "dnd", label: "Personagem de D&D", short: "Personagem" },
  dnd_monster: { system: "dnd", label: "Monstro ou chefe de D&D", short: "Monstro/Chefe" },
  op_agent: { system: "op", label: "Agente de Ordem Paranormal", short: "Agente" },
  op_threat: { system: "op", label: "Ameaça de Ordem Paranormal", short: "Ameaça" },
} as const;
export type SheetKind = keyof typeof SHEET_KINDS;

export const RULE_VERSIONS = {
  "dnd-5e-2024": { system: "dnd", label: "D&D 5ª edição – regras de 2024 (SRD 5.2)" },
  "dnd-5e-2014": { system: "dnd", label: "D&D 5ª edição – regras de 2014 (SRD 5.1)" },
  "op-1": { system: "op", label: "Ordem Paranormal RPG – Livro de Regras (1ª edição)" },
} as const;
export type RuleVersion = keyof typeof RULE_VERSIONS;

export const SystemSchema = z.enum(["dnd", "op"]);
export const KindSchema = z.enum(["dnd_pc", "dnd_monster", "op_agent", "op_threat"]);
export const VersionSchema = z.enum(["dnd-5e-2024", "dnd-5e-2014", "op-1"]);

export const CitationSchema = z.object({
  bookId: z.string(),
  bookTitle: z.string(),
  pageIndex: z.number().int().positive(), // posição no arquivo
  printedLabel: z.string().nullable().optional(), // numeração impressa, se identificada
  chunkId: z.string().optional(),
});
export type Citation = z.infer<typeof CitationSchema>;

export const FeatureSchema = z.object({
  id: z.string(),
  name: z.string().min(1).max(200),
  text: z.string().max(20000).default(""),
  category: z
    .enum(["habilidade", "magia", "ritual", "acao", "reacao", "acao_bonus", "acao_lendaria", "traco", "poder", "equipamento"])
    .default("habilidade"),
  origin: z.enum(["regra", "livro", "homebrew", "ia", "manual"]).default("manual"),
  homebrew: z.boolean().default(false),
  approvedAsHouseRule: z.boolean().default(false),
  cost: z.string().max(200).optional(),
  duration: z.string().max(200).optional(),
  limits: z.string().max(300).optional(),
  recovery: z.string().max(200).optional(),
  level: z.number().int().min(0).max(20).optional(), // círculo/nível de magia
  citation: CitationSchema.optional(),
  locked: z.boolean().default(false), // confirmado pelo usuário: IA não altera
});
export type Feature = z.infer<typeof FeatureSchema>;

export const OverrideSchema = z.object({
  value: z.union([z.number(), z.string()]),
  reason: z.string().min(1, "Informe o motivo do ajuste").max(500),
  by: z.string().default("mestre"),
  at: z.string(),
});
export type Override = z.infer<typeof OverrideSchema>;

export const ManualValueSchema = z.object({
  value: z.string().max(2000),
  origin: z.string().max(300), // de onde veio o valor (ex.: "Livro X p. 42", "decisão do mestre")
});

const Abilities6 = z.object({
  str: z.number().int().min(1).max(30),
  dex: z.number().int().min(1).max(30),
  con: z.number().int().min(1).max(30),
  int: z.number().int().min(1).max(30),
  wis: z.number().int().min(1).max(30),
  cha: z.number().int().min(1).max(30),
});
export type Abilities6 = z.infer<typeof Abilities6>;
const PartialAbilities = z.object({
  str: z.number().int().optional(),
  dex: z.number().int().optional(),
  con: z.number().int().optional(),
  int: z.number().int().optional(),
  wis: z.number().int().optional(),
  cha: z.number().int().optional(),
});

export const DndPcBuildSchema = z.object({
  level: z.number().int().min(1).max(20).default(1),
  speciesId: z.string().default(""),
  classId: z.string().default(""),
  subclass: z.string().default(""),
  backgroundId: z.string().default(""),
  abilityMethod: z.enum(["manual", "padrao", "compra", "rolado"]).default("manual"),
  baseAbilities: Abilities6.default({ str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 }),
  /** Bônus da origem (antecedente em 2024 / raça em 2014) escolhidos pelo jogador */
  originBonuses: PartialAbilities.default({}),
  /** Aumentos de atributo por nível (ASI) */
  asiBonuses: PartialAbilities.default({}),
  /** Talentos adicionais (ids conhecidos ou texto livre) */
  feats: z.array(z.string()).default([]),
  skillChoices: z.array(z.string()).default([]),
  extraSkills: z.array(z.string()).default([]), // perícias de outras fontes (talentos, espécie)
  expertise: z.array(z.string()).default([]),
  hpMethod: z.enum(["media", "rolado"]).default("media"),
  /** Resultados rolados do dado de vida, níveis 2..N. Guardados; nunca sorteados de novo pelo sistema. */
  hpRolls: z.array(z.number().int().min(1).max(12)).default([]),
  armorId: z.string().default("nenhuma"),
  shield: z.boolean().default(false),
  weapons: z.array(z.string()).default([]),
  customAttacks: z
    .array(z.object({ name: z.string(), bonus: z.string(), damage: z.string(), notes: z.string().default("") }))
    .default([]),
  giantAncestry: z.string().default(""),
  languages: z.string().default(""),
  equipment: z.string().default(""),
  alignment: z.string().default(""),
});
export type DndPcBuild = z.infer<typeof DndPcBuildSchema>;

export const DndMonsterBuildSchema = z.object({
  mode: z.enum(["nd", "grupo"]).default("nd"),
  targetCR: z.string().default("1"),
  party: z
    .object({
      size: z.number().int().min(1).max(10),
      level: z.number().int().min(1).max(20),
      difficulty: z.enum(["baixa", "moderada", "alta"]),
    })
    .default({ size: 4, level: 1, difficulty: "moderada" }),
  isBoss: z.boolean().default(false),
  size: z.string().default("Médio"),
  creatureType: z.string().default("Monstruosidade"),
  alignment: z.string().default("Neutro"),
  abilities: Abilities6.default({ str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 }),
  saves: z.array(z.string()).default([]),
  skills: z.array(z.string()).default([]),
  speed: z.string().default("9 m"),
  senses: z.string().default(""),
  languages: z.string().default(""),
  defenses: z.string().default(""), // resistências/imunidades
  legendaryPerRound: z.number().int().min(0).max(5).default(0),
});
export type DndMonsterBuild = z.infer<typeof DndMonsterBuildSchema>;

const OpAttrs = z.object({
  agi: z.number().int().min(0).max(10),
  for: z.number().int().min(0).max(10),
  int: z.number().int().min(0).max(10),
  pre: z.number().int().min(0).max(10),
  vig: z.number().int().min(0).max(10),
});
export type OpAttrs = z.infer<typeof OpAttrs>;

export const OpAgentBuildSchema = z.object({
  nex: z.number().int().min(5).max(99).default(5),
  classId: z.string().default(""),
  originId: z.string().default(""),
  trilha: z.string().default(""),
  attrMethod: z.enum(["criacao", "manual"]).default("criacao"),
  attributes: OpAttrs.default({ agi: 1, for: 1, int: 1, pre: 1, vig: 1 }),
  /** Aumentos de atributo por NEX (20/50/80/95%) */
  attrIncreases: z.array(z.enum(["agi", "for", "int", "pre", "vig"])).default([]),
  classChoices: z.object({ lutaOuPontaria: z.string().default(""), fortOuRefl: z.string().default("") }).default({ lutaOuPontaria: "", fortOuRefl: "" }),
  trainedSkills: z.array(z.string()).default([]), // perícias escolhidas da classe (além das automáticas)
  originSkillsCustom: z.array(z.string()).default([]), // para origens com escolha livre
  veteranSkills: z.array(z.string()).default([]),
  expertSkills: z.array(z.string()).default([]),
  protection: z.enum(["nenhuma", "leve", "pesada"]).default("nenhuma"),
  defenseBonus: z.number().int().min(-10).max(20).default(0),
  attacks: z
    .array(z.object({ name: z.string(), skill: z.enum(["luta", "pontaria"]), damage: z.string(), critical: z.string().default("20"), range: z.string().default(""), notes: z.string().default("") }))
    .default([]),
  patente: z.string().default("Recruta"),
  equipment: z.string().default(""),
});
export type OpAgentBuild = z.infer<typeof OpAgentBuildSchema>;

export const OpThreatBuildSchema = z.object({
  threatType: z.enum(["criatura", "humano"]).default("criatura"),
  vd: z.number().int().min(5).max(400).default(20),
  element: z.enum(["", "sangue", "morte", "conhecimento", "energia", "medo"]).default(""),
  size: z.string().default("Médio"),
  attributes: OpAttrs.default({ agi: 1, for: 1, int: 1, pre: 1, vig: 1 }),
  speed: z.string().default("9 m"),
  senses: z.string().default(""),
  resistances: z.string().default(""),
  vulnerabilities: z.string().default(""),
  presence: z
    .object({ enabled: z.boolean(), dt: z.number().int().optional(), damage: z.string().optional(), nexImmune: z.number().int().optional() })
    .default({ enabled: false }),
  enigma: z.string().default(""),
  skillsText: z.string().default(""),
});
export type OpThreatBuild = z.infer<typeof OpThreatBuildSchema>;

export const SessionStateSchema = z.object({
  hpCurrent: z.number().int().nullable().default(null),
  tempHp: z.number().int().min(0).default(0),
  peCurrent: z.number().int().nullable().default(null),
  sanCurrent: z.number().int().nullable().default(null),
  resourcesUsed: z.record(z.string(), z.number().int().min(0)).default({}),
  slotsUsed: z.record(z.string(), z.number().int().min(0)).default({}),
  conditions: z.string().default(""),
  log: z
    .array(z.object({ at: z.string(), kind: z.string(), amount: z.number().optional(), text: z.string() }))
    .default([]),
});
export type SessionState = z.infer<typeof SessionStateSchema>;

export const AdaptationSchema = z.object({
  reference: z.string().default(""),
  isRealPerson: z.boolean().default(false),
  notes: z
    .array(z.object({ trait: z.string(), result: z.string(), kind: z.enum(["mecanica", "narrativa"]), homebrew: z.boolean().default(false) }))
    .default([]),
});

const BaseDoc = {
  schemaVersion: z.literal(1).default(1),
  version: VersionSchema,
  name: z.string().max(200).default(""),
  concept: z.string().max(5000).default(""),
  player: z.string().max(200).default(""),
  notes: z.string().max(20000).default(""),
  appearance: z.string().max(5000).default(""),
  features: z.array(FeatureSchema).default([]),
  overrides: z.record(z.string(), OverrideSchema).default({}),
  manual: z.record(z.string(), ManualValueSchema).default({}),
  adaptation: AdaptationSchema.optional(),
  /** Campos confirmados pelo usuário (a IA não pode alterá-los) */
  confirmed: z.array(z.string()).default([]),
  aiRulesMode: z.enum(["livros", "casa"]).default("livros"),
  houseVariants: z.record(z.string(), z.boolean()).default({}),
};

export const SheetDocSchema = z.discriminatedUnion("kind", [
  z.object({ ...BaseDoc, system: z.literal("dnd"), kind: z.literal("dnd_pc"), build: DndPcBuildSchema }),
  z.object({ ...BaseDoc, system: z.literal("dnd"), kind: z.literal("dnd_monster"), build: DndMonsterBuildSchema }),
  z.object({ ...BaseDoc, system: z.literal("op"), kind: z.literal("op_agent"), build: OpAgentBuildSchema }),
  z.object({ ...BaseDoc, system: z.literal("op"), kind: z.literal("op_threat"), build: OpThreatBuildSchema }),
]);
export type SheetDoc = z.infer<typeof SheetDocSchema>;
export type DocOf<K extends SheetKind> = Extract<SheetDoc, { kind: K }>;

export function newDoc(kind: SheetKind, version: RuleVersion, name = ""): SheetDoc {
  const system = SHEET_KINDS[kind].system;
  return SheetDocSchema.parse({ kind, system, version, name, build: {} });
}

export const SourcesSchema = z.object({
  presetId: z.string().nullable().optional(),
  presetName: z.string().optional(),
  template: z.object({ id: z.string(), name: z.string(), revision: z.number().int() }).optional(),
  books: z
    .array(z.object({ id: z.string(), title: z.string(), revision: z.number().int(), edition: z.string().default(""), category: z.string().default("") }))
    .default([]),
  rulesBase: z.string().optional(),
});
export type Sources = z.infer<typeof SourcesSchema>;

/** Arquivo de exportação/importação JSON */
export const ExportFileSchema = z.object({
  format: z.literal("fichas-rpg"),
  formatVersion: z.literal(1),
  exportedAt: z.string(),
  sheet: z.object({
    name: z.string(),
    system: SystemSchema,
    version: VersionSchema,
    kind: KindSchema,
    status: z.enum(["rascunho", "completa"]).default("rascunho"),
    doc: SheetDocSchema,
    sessionState: SessionStateSchema.prefault({}),
    sources: SourcesSchema.default({ books: [] }),
    computedSnapshot: z.record(z.string(), z.any()).optional(),
  }),
});
export type ExportFile = z.infer<typeof ExportFileSchema>;

export function uid(prefix = "f"): string {
  return prefix + "_" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}
