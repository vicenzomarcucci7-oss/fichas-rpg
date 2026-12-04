/** Fichas de exemplo (dados de DEMONSTRAÇÃO) usadas para validar o mapeamento de modelos. */
import { newDoc, type SheetDoc, type SheetKind, uid } from "@/rules/doc";

const LONG = "Texto longo de verificação com acentuação: ação, coração, órfão, pêssego, ç, à, ü. ".repeat(14);

export function sampleDoc(kind: SheetKind): SheetDoc {
  const d = newDoc(kind, kind.startsWith("dnd") ? "dnd-5e-2024" : "op-1", "Exemplo de Validação Ãçéntuado");
  d.notes = LONG;
  const feats = Array.from({ length: 6 }, (_, i) => ({ id: uid(), name: `Habilidade de teste ${i + 1}`, text: LONG.slice(0, 400), category: "habilidade" as const, origin: "manual" as const, homebrew: false, approvedAsHouseRule: false, locked: false }));
  d.features = feats;
  if (d.kind === "dnd_pc") {
    d.build = { ...d.build, level: 5, speciesId: "golias", classId: "barbaro", subclass: "Caminho do Berserker (SRD)", backgroundId: "soldado", abilityMethod: "padrao", baseAbilities: { str: 15, dex: 13, con: 14, int: 8, wis: 12, cha: 10 }, originBonuses: { str: 2, con: 1 }, skillChoices: ["percepcao", "sobrevivencia"], weapons: ["machado-grande", "azagaia"], giantAncestry: "Pedra", equipment: "Machado grande, 4 azagaias, kit de explorador. " + LONG.slice(0, 200) };
  }
  if (d.kind === "op_agent") {
    d.build = { ...d.build, nex: 35, classId: "combatente", originId: "lutador", trilha: "Guerreiro", attributes: { agi: 2, for: 3, int: 1, pre: 1, vig: 2 }, attrIncreases: ["for"], classChoices: { lutaOuPontaria: "luta", fortOuRefl: "fortitude" }, trainedSkills: ["atletismo", "iniciativa"], veteranSkills: ["luta", "fortitude", "atletismo"], attacks: [{ name: "Katana", skill: "luta", damage: "1d10", critical: "19", range: "corpo a corpo", notes: "" }], equipment: "Katana, colete leve. " + LONG.slice(0, 200) };
  }
  if (d.kind === "dnd_monster") d.build = { ...d.build, targetCR: "8", isBoss: true, legendaryPerRound: 2 };
  if (d.kind === "op_threat") d.build = { ...d.build, vd: 40, element: "sangue", presence: { enabled: true } };
  return d;
}
