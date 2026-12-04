import { describe, expect, it } from "vitest";
import { computeSheet, newDoc, SheetDocSchema, type DocOf } from "@/rules";
import { crForParty } from "@/rules/dnd/monster";

function golias(): DocOf<"dnd_pc"> {
  const d = newDoc("dnd_pc", "dnd-5e-2024", "Teste Golias") as DocOf<"dnd_pc">;
  d.build = {
    ...d.build,
    level: 5,
    speciesId: "golias",
    classId: "barbaro",
    subclass: "Caminho do Berserker (SRD)",
    backgroundId: "soldado",
    abilityMethod: "padrao",
    baseAbilities: { str: 15, dex: 13, con: 14, int: 8, wis: 12, cha: 10 },
    originBonuses: { str: 2, con: 1 },
    asiBonuses: { str: 1, con: 1 },
    skillChoices: ["percepcao", "sobrevivencia"],
    giantAncestry: "Pedra",
    weapons: ["machado-grande"],
  };
  return d;
}

describe("D&D – bárbaro golias 2024", () => {
  it("calcula atributos, PV, CA e ataques", () => {
    const d = golias();
    const c = computeSheet(d);
    // FOR 15+2+1 = 18, CON 14+1+1 = 16
    expect(c.abilities.find((a) => a.key === "str")!.score).toBe(18);
    expect(c.abilities.find((a) => a.key === "con")!.score).toBe(16);
    // PV: 12 + 7×4 + 3×5 = 55
    expect(c.fields.hp.value).toBe(55);
    // CA sem armadura: 10 + DES 1 + CON 3 = 14
    expect(c.fields.ac.value).toBe(14);
    expect(c.fields.pb.value).toBe(3);
    // ataque: FOR +4 + prof +3
    expect(c.attacks[0].hit).toBe("+7");
    expect(c.attacks[0].damage).toBe("1d12+4");
    // deslocamento: 35 + 10 (Movimento Rápido)
    expect(c.fields.speed.value).toBe(45);
    expect(c.resources.find((r) => r.id === "furia")!.max).toBe(3);
    expect(c.issues.filter((i) => i.level === "erro")).toEqual([]);
  });

  it("recalcula PV ao alterar Constituição", () => {
    const d = golias();
    d.build.baseAbilities.con = 16; // padrao inválido, mas trocar para manual
    d.build.abilityMethod = "manual";
    const c = computeSheet(d);
    // CON 18 → +4: 12 + 28 + 20 = 60
    expect(c.fields.hp.value).toBe(60);
  });

  it("vida rolada usa resultados guardados e pede os que faltam", () => {
    const d = golias();
    d.build.hpMethod = "rolado";
    d.build.hpRolls = [10, 3];
    let c = computeSheet(d);
    expect(c.fields.hp.pending).toMatch(/4, 5/);
    d.build.hpRolls = [10, 3, 12, 1];
    c = computeSheet(d);
    expect(c.fields.hp.value).toBe(12 + 26 + 15);
    // editar outro campo não altera as rolagens
    d.build.armorId = "couro";
    c = computeSheet(d);
    expect(c.fields.hp.value).toBe(53);
  });

  it("ajuste manual do mestre tem prioridade e guarda motivo", () => {
    const d = golias();
    d.overrides.hp = { value: 70, reason: "Bênção do templo", by: "mestre", at: new Date().toISOString() };
    const c = computeSheet(d);
    expect(c.fields.hp.value).toBe(70);
    expect(c.fields.hp.computed).toBe(55);
    expect(c.fields.hp.override?.reason).toBe("Bênção do templo");
  });

  it("sinaliza subclasse inválida ao baixar o nível", () => {
    const d = golias();
    d.build.level = 2;
    const c = computeSheet(d);
    expect(c.issues.some((i) => i.field === "subclass")).toBe(true);
  });
});

describe("D&D – conjuração", () => {
  it("mago 2014 nível 5", () => {
    const d = newDoc("dnd_pc", "dnd-5e-2014") as DocOf<"dnd_pc">;
    d.build = { ...d.build, level: 5, classId: "mago", speciesId: "alto-elfo", backgroundId: "sabio", baseAbilities: { str: 8, dex: 14, con: 13, int: 15, wis: 12, cha: 10 } };
    const c = computeSheet(d);
    // INT 15+1 = 16 (+3); CD 8+3+3=14
    expect(c.spellcasting!.dc.value).toBe(14);
    expect(c.spellcasting!.attack.display).toBe("+6");
    expect(c.spellcasting!.slots.map((s) => s.total)).toEqual([4, 3, 2]);
    expect(c.spellcasting!.prepared!.value).toBe(8);
  });
  it("paladino 2024 nível 1 já conjura; 2014 não", () => {
    const a = newDoc("dnd_pc", "dnd-5e-2024") as DocOf<"dnd_pc">;
    a.build = { ...a.build, classId: "paladino", level: 1 };
    expect(computeSheet(a).spellcasting!.slots).toEqual([{ level: 1, total: 2 }]);
    const b = newDoc("dnd_pc", "dnd-5e-2014") as DocOf<"dnd_pc">;
    b.build = { ...b.build, classId: "paladino", level: 1 };
    expect(computeSheet(b).spellcasting!.slots).toEqual([]);
  });
});

describe("Ordem Paranormal – agente", () => {
  it("combatente NEX 35%", () => {
    const d = newDoc("op_agent", "op-1") as DocOf<"op_agent">;
    d.build = {
      ...d.build, nex: 35, classId: "combatente", originId: "lutador", trilha: "Guerreiro",
      attributes: { agi: 2, for: 3, int: 1, pre: 1, vig: 2 }, attrIncreases: ["for"],
      classChoices: { lutaOuPontaria: "luta", fortOuRefl: "fortitude" },
      trainedSkills: ["atletismo", "iniciativa"], veteranSkills: ["luta", "fortitude", "atletismo"],
    };
    const c = computeSheet(d);
    // PV: 20 + VIG 2 + (4+2)×6 = 58
    expect(c.fields.pv.value).toBe(58);
    // PE: 2 + PRE 1 + (2+1)×6 = 21
    expect(c.fields.pe.value).toBe(21);
    // SAN: 12 + 3×6 = 30
    expect(c.fields.san.value).toBe(30);
    expect(c.fields.defesa.value).toBe(12);
    expect(c.fields.peLimit.value).toBe(7);
    expect(c.skills.find((s) => s.key === "luta")!.display).toBe("4d20+10");
    expect(c.issues.filter((i) => i.level === "erro")).toEqual([]);
  });
  it("valida distribuição de atributos de criação", () => {
    const d = newDoc("op_agent", "op-1") as DocOf<"op_agent">;
    d.build.attributes = { agi: 4, for: 0, int: 0, pre: 1, vig: 1 };
    const c = computeSheet(d);
    expect(c.issues.some((i) => /apenas um atributo/i.test(i.message))).toBe(true);
    expect(c.issues.some((i) => /máximo de um atributo é 3/i.test(i.message))).toBe(true);
  });
});

describe("Monstros e ameaças", () => {
  it("ND para 4 personagens de nível 5", () => {
    expect(crForParty(4, 5, "alta").cr).toBe("8");
    expect(crForParty(4, 5, "moderada").cr).toBe("7");
  });
  it("adversário humano conclui sem campos de criatura", () => {
    const d = newDoc("op_threat", "op-1", "Capanga") as DocOf<"op_threat">;
    d.build.threatType = "humano";
    d.features.push({ id: "a1", name: "Pistola", text: "Ataque à distância", category: "acao", origin: "manual", homebrew: false, approvedAsHouseRule: false, locked: false });
    const c = computeSheet(d);
    expect(c.pending).toEqual([]);
  });
  it("valida o documento com Zod", () => {
    expect(() => SheetDocSchema.parse({ kind: "dnd_pc", system: "op", version: "op-1", build: {} })).toThrow();
  });
});
