/**
 * Modelos de ficha: layouts próprios (embutidos no código) e PDFs cadastrados pelo usuário.
 * Define as chaves internas que podem ser mapeadas e gera os valores de uma ficha para preenchimento.
 */
import type { SheetDoc, SheetKind } from "@/rules/doc";
import type { Computed } from "@/rules/computed";
import { SKILLS, ABILITIES } from "@/rules/dnd/data";
import { OP_SKILLS, OP_ATTRS } from "@/rules/op/data";

export const BUILTIN_TEMPLATES: { id: string; name: string; sheetKind: SheetKind; system: "dnd" | "op" }[] = [
  { id: "builtin:dnd_pc", name: "Layout próprio – Personagem de D&D (A4)", sheetKind: "dnd_pc", system: "dnd" },
  { id: "builtin:dnd_monster", name: "Layout próprio – Bloco de estatísticas de monstro (A4)", sheetKind: "dnd_monster", system: "dnd" },
  { id: "builtin:op_agent", name: "Layout próprio – Dossiê de agente (A4)", sheetKind: "op_agent", system: "op" },
  { id: "builtin:op_threat", name: "Layout próprio – Ficha de ameaça (A4)", sheetKind: "op_threat", system: "op" },
];
export const BUILTIN_REVISION = 1;

export type MapKey = { key: string; label: string; type: "texto" | "caixa" | "longo"; group: string; essential?: boolean };

export function mappableKeys(kind: SheetKind): MapKey[] {
  const k: MapKey[] = [];
  const add = (key: string, label: string, type: MapKey["type"], group: string, essential = false) => k.push({ key, label, type, group, essential });
  add("name", "Nome", "texto", "Identificação", true);
  add("player", "Jogador", "texto", "Identificação");
  if (kind === "dnd_pc") {
    add("classLevel", "Classe e nível", "texto", "Identificação", true);
    add("species", "Espécie/raça", "texto", "Identificação");
    add("background", "Antecedente", "texto", "Identificação");
    add("subclass", "Subclasse", "texto", "Identificação");
    add("alignment", "Tendência", "texto", "Identificação");
    for (const a of ABILITIES) {
      add(`attr.${a.key}`, `${a.label} (valor)`, "texto", "Atributos", true);
      add(`attr.${a.key}.mod`, `${a.label} (modificador)`, "texto", "Atributos", true);
      add(`save.${a.key}`, `Resistência ${a.short}`, "texto", "Resistências");
      add(`save.${a.key}.prof`, `Resistência ${a.short} – proficiente`, "caixa", "Resistências");
    }
    for (const s of SKILLS) {
      add(`skill.${s.key}`, s.label, "texto", "Perícias", true);
      add(`skill.${s.key}.prof`, `${s.label} – proficiente`, "caixa", "Perícias", true);
    }
    for (const f of [["pb", "Bônus de proficiência"], ["ac", "CA"], ["init", "Iniciativa"], ["speed", "Deslocamento"], ["hp", "PV máximos"], ["hitDice", "Dados de vida"], ["passive", "Percepção passiva"]])
      add(f[0], f[1], "texto", "Combate", f[0] === "hp");
    for (let i = 1; i <= 3; i++) {
      add(`atk.${i}.name`, `Ataque ${i} – nome`, "texto", "Ataques");
      add(`atk.${i}.hit`, `Ataque ${i} – bônus`, "texto", "Ataques");
      add(`atk.${i}.damage`, `Ataque ${i} – dano`, "texto", "Ataques");
    }
    add("spell.ability", "Atributo de conjuração", "texto", "Magia");
    add("spell.dc", "CD de magia", "texto", "Magia");
    add("spell.atk", "Ataque mágico", "texto", "Magia");
    add("spells", "Magias (texto longo)", "longo", "Magia");
    add("equipment", "Equipamento", "longo", "Textos");
    add("languages", "Idiomas e proficiências", "longo", "Textos");
  }
  if (kind === "dnd_monster") {
    add("subtitle", "Tamanho, tipo e tendência", "texto", "Identificação");
    for (const f of ["ac", "hp", "hitDice", "speed", "cr", "pb", "init"]) add(f, f.toUpperCase(), "texto", "Estatísticas", f === "hp");
    for (const a of ABILITIES) add(`attr.${a.key}`, `${a.label}`, "texto", "Atributos", true);
    add("statInfo", "Sentidos, idiomas, defesas", "longo", "Estatísticas");
    add("actions", "Ações (texto longo)", "longo", "Ações");
  }
  if (kind === "op_agent") {
    add("class", "Classe", "texto", "Identificação", true);
    add("origin", "Origem", "texto", "Identificação");
    add("nex", "NEX", "texto", "Identificação", true);
    add("trilha", "Trilha", "texto", "Identificação");
    add("patente", "Patente", "texto", "Identificação");
    for (const a of OP_ATTRS) add(`attr.${a.key}`, a.label, "texto", "Atributos", true);
    for (const f of [["pv", "PV máximos"], ["pe", "PE máximos"], ["san", "Sanidade máxima"], ["defesa", "Defesa"], ["peLimit", "Limite de PE/turno"], ["deslocamento", "Deslocamento"], ["ritualDT", "DT de rituais"]])
      add(f[0], f[1], "texto", "Status", f[0] === "pv");
    for (const s of OP_SKILLS) {
      add(`skill.${s.key}`, `${s.label} (bônus)`, "texto", "Perícias", true);
      add(`skill.${s.key}.trained`, `${s.label} – treinada`, "caixa", "Perícias");
    }
    for (let i = 1; i <= 3; i++) {
      add(`atk.${i}.name`, `Ataque ${i} – nome`, "texto", "Ataques");
      add(`atk.${i}.hit`, `Ataque ${i} – teste`, "texto", "Ataques");
      add(`atk.${i}.damage`, `Ataque ${i} – dano`, "texto", "Ataques");
    }
    add("skillsList", "Perícias treinadas (lista)", "longo", "Perícias");
    add("rituals", "Rituais (texto longo)", "longo", "Rituais");
    add("equipment", "Inventário", "longo", "Textos");
  }
  if (kind === "op_threat") {
    add("subtitle", "Tipo/elemento", "texto", "Identificação");
    for (const f of ["vd", "defesa", "pv", "deslocamento", "dt"]) add(f, f.toUpperCase(), "texto", "Estatísticas", f === "pv");
    for (const a of OP_ATTRS) add(`attr.${a.key}`, a.label, "texto", "Atributos", true);
    add("presence", "Presença perturbadora", "longo", "Paranormal");
    add("statInfo", "Sentidos, resistências", "longo", "Estatísticas");
    add("actions", "Ações (texto longo)", "longo", "Ações");
  }
  add("features", "Habilidades e características (texto longo)", "longo", "Textos", true);
  add("notes", "Anotações / história", "longo", "Textos");
  return k;
}

function featureText(c: Computed, filter: (cat: string) => boolean): string {
  return c.features
    .filter((f) => filter(f.category))
    .map((f) => {
      const extra = [f.cost && `Custo: ${f.cost}`, f.duration && `Duração: ${f.duration}`, f.limits && `Limites: ${f.limits}`, f.recovery && `Recuperação: ${f.recovery}`].filter(Boolean).join(" · ");
      const tag = f.homebrew ? " [homebrew]" : "";
      return `${f.name}${tag}. ${f.text}${extra ? ` (${extra})` : ""}`;
    })
    .join("\n\n");
}

/** Valores textuais/booleanos para preencher um modelo. */
export function sheetValues(doc: SheetDoc, c: Computed): Record<string, string | boolean> {
  const v: Record<string, string | boolean> = {};
  const f = (k: string) => (c.fields[k] ? c.fields[k].display : "");
  v.name = doc.name;
  v.player = doc.player;
  v.notes = [doc.concept, doc.appearance, doc.notes].filter(Boolean).join("\n\n");
  c.attacks.slice(0, 3).forEach((a, i) => {
    v[`atk.${i + 1}.name`] = a.name;
    v[`atk.${i + 1}.hit`] = a.hit;
    v[`atk.${i + 1}.damage`] = a.damage + (a.notes ? ` (${a.notes})` : "");
  });
  if (doc.kind === "dnd_pc") {
    const info = Object.fromEntries(c.info.map((i) => [i.label, i.value]));
    v.classLevel = info["Classe e nível"] ?? "";
    v.species = info["Espécie"] ?? info["Raça"] ?? "";
    v.background = info["Antecedente"] ?? "";
    v.subclass = doc.build.subclass;
    v.alignment = doc.build.alignment;
    for (const a of c.abilities) {
      v[`attr.${a.key}`] = String(a.score);
      v[`attr.${a.key}.mod`] = a.display;
    }
    for (const s of c.saves) v[`save.${s.key}`] = s.display;
    for (const s of ["str", "dex", "con", "int", "wis", "cha"]) {
      v[`save.${s}`] = f(`save.${s}`);
      v[`save.${s}.prof`] = c.saves.some((x) => x.key === s && x.grade);
    }
    for (const s of c.skills) {
      v[`skill.${s.key}`] = s.display;
      v[`skill.${s.key}.prof`] = !!s.grade;
    }
    for (const k of ["pb", "ac", "init", "speed", "hp", "hitDice", "passive"]) v[k] = f(k);
    if (c.spellcasting) {
      v["spell.ability"] = c.spellcasting.ability;
      v["spell.dc"] = c.spellcasting.dc.display;
      v["spell.atk"] = c.spellcasting.attack.display;
      const slots = c.spellcasting.slots.map((s) => `${s.level}º: ${s.total}`).join("  ");
      v.spells = [slots && `Espaços: ${slots}`, c.spellcasting.pactSlots && `Pacto: ${c.spellcasting.pactSlots.total} de ${c.spellcasting.pactSlots.level}º`, featureText(c, (x) => x === "magia")].filter(Boolean).join("\n");
    }
    v.equipment = doc.build.equipment;
    v.languages = doc.build.languages;
    v.features = featureText(c, (x) => x !== "magia");
  }
  if (doc.kind === "dnd_monster") {
    v.subtitle = c.subtitle;
    for (const k of ["ac", "hp", "hitDice", "speed", "cr", "pb", "init"]) v[k] = f(k);
    for (const a of c.abilities) v[`attr.${a.key}`] = `${a.score} (${a.display})`;
    v.statInfo = c.info.map((i) => `${i.label}: ${i.value}`).join("\n");
    v.actions = featureText(c, (x) => ["acao", "acao_bonus", "reacao", "acao_lendaria"].includes(x));
    v.features = featureText(c, (x) => !["acao", "acao_bonus", "reacao", "acao_lendaria"].includes(x));
  }
  if (doc.kind === "op_agent") {
    const info = Object.fromEntries(c.info.map((i) => [i.label, i.value]));
    v.class = info["Classe"] ?? "";
    v.origin = info["Origem"] ?? "";
    v.nex = `${doc.build.nex}%`;
    v.trilha = doc.build.trilha;
    v.patente = doc.build.patente;
    for (const a of c.abilities) v[`attr.${a.key}`] = String(a.score);
    for (const k of ["pv", "pe", "san", "defesa", "peLimit", "deslocamento", "ritualDT"]) v[k] = f(k);
    for (const s of c.skills) {
      v[`skill.${s.key}`] = s.bonus ? `+${s.bonus}` : "0";
      v[`skill.${s.key}.trained`] = !!s.grade;
    }
    v.skillsList = c.skills.filter((s) => s.grade).map((s) => `${s.label} (${s.grade}) ${s.display}`).join("; ");
    v.rituals = featureText(c, (x) => x === "ritual");
    v.equipment = doc.build.equipment;
    v.features = featureText(c, (x) => x !== "ritual");
  }
  if (doc.kind === "op_threat") {
    v.subtitle = c.subtitle;
    for (const k of ["vd", "defesa", "pv", "deslocamento", "dt"]) v[k] = f(k);
    for (const a of c.abilities) v[`attr.${a.key}`] = String(a.score);
    v.presence = c.fields.presence ? c.fields.presence.display + (doc.build.enigma ? `\nEnigma de Medo: ${doc.build.enigma}` : "") : "";
    v.statInfo = c.info.map((i) => `${i.label}: ${i.value}`).join("\n");
    v.actions = featureText(c, (x) => ["acao", "acao_bonus", "reacao"].includes(x));
    v.features = featureText(c, (x) => !["acao", "acao_bonus", "reacao"].includes(x));
  }
  return v;
}

/** Sugestão automática de mapeamento a partir dos nomes dos campos de um PDF preenchível. */
const SYNONYMS: Record<string, string[]> = {
  name: ["charactername", "nome", "nomedopersonagem", "personagem", "nomeagente", "agente"],
  player: ["playername", "jogador"],
  classLevel: ["classlevel", "classeenivel", "classe nivel"],
  class: ["classe"],
  species: ["race", "raca", "especie"],
  background: ["background", "antecedente"],
  alignment: ["alignment", "tendencia"],
  "attr.str": ["str", "forca", "for"],
  "attr.dex": ["dex", "destreza", "des"],
  "attr.con": ["con", "constituicao"],
  "attr.int": ["int", "inteligencia", "intelecto"],
  "attr.wis": ["wis", "sabedoria", "sab"],
  "attr.cha": ["cha", "carisma", "car"],
  "attr.str.mod": ["strmod", "formod"],
  "attr.dex.mod": ["dexmod", "desmod"],
  "attr.con.mod": ["conmod"],
  "attr.int.mod": ["intmod"],
  "attr.wis.mod": ["wismod", "sabmod"],
  "attr.cha.mod": ["chamod", "carmod"],
  "attr.agi": ["agi", "agilidade"],
  "attr.for": ["forca", "for"],
  "attr.pre": ["pre", "presenca"],
  "attr.vig": ["vig", "vigor"],
  pb: ["profbonus", "proficiencia", "bonusdeproficiencia"],
  ac: ["ac", "ca", "classedearmadura"],
  init: ["initiative", "iniciativa"],
  speed: ["speed", "deslocamento"],
  hp: ["hpmax", "pvmax", "pv", "pontosdevida", "vidamaxima"],
  pv: ["pv", "pvmax", "vida", "pontosdevida"],
  pe: ["pe", "pemax", "esforco", "pontosdeesforco"],
  san: ["san", "sanidade", "sanmax"],
  defesa: ["defesa"],
  nex: ["nex"],
  trilha: ["trilha"],
  origin: ["origem"],
  hitDice: ["hdtotal", "dadosdevida"],
  passive: ["passive", "passiva", "percepcaopassiva"],
  features: ["features and traits", "featuresandtraits", "habilidades", "caracteristicas", "poderes"],
  equipment: ["equipment", "equipamento", "inventario"],
  notes: ["backstory", "historia", "anotacoes", "notas"],
  spells: ["spells", "magias"],
  rituals: ["rituais"],
  languages: ["proficiencieslang", "idiomas"],
};

// nomes em inglês usados por fichas preenchíveis comuns
const SKILL_EN: Record<string, string> = { acrobacia: "acrobatics", adestrar: "animal", arcanismo: "arcana", atletismo: "athletics", atuacao: "performance", enganacao: "deception", furtividade: "stealth", historia: "history", intimidacao: "intimidation", intuicao: "insight", investigacao: "investigation", medicina: "medicine", natureza: "nature", percepcao: "perception", persuasao: "persuasion", prestidigitacao: "sleightofhand", religiao: "religion", sobrevivencia: "survival" };
for (const [k, en] of Object.entries(SKILL_EN)) {
  SYNONYMS[`skill.${k}`] = [en];
  SYNONYMS[`skill.${k}.prof`] = [`${en}prof`, `chk${en}`];
}
for (let i = 1; i <= 3; i++) {
  SYNONYMS[`atk.${i}.name`] = [`wpnname${i}`, `arma${i}`];
  SYNONYMS[`atk.${i}.hit`] = [`wpn${i}atkbonus`, `ataque${i}`];
  SYNONYMS[`atk.${i}.damage`] = [`wpn${i}damage`, `dano${i}`];
}

export function normalizeName(s: string) {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

export function suggestMapping(kind: SheetKind, fields: { name: string; type: string }[]): Record<string, { field: string }> {
  const keys = mappableKeys(kind);
  const out: Record<string, { field: string }> = {};
  const used = new Set<string>();
  for (const mk of keys) {
    const cands = [normalizeName(mk.label), normalizeName(mk.key), ...(SYNONYMS[mk.key] ?? []).map(normalizeName)];
    const want = mk.type === "caixa" ? "checkbox" : "text";
    const hit = fields.find((f) => !used.has(f.name) && f.type === want && cands.includes(normalizeName(f.name)));
    if (hit) {
      out[mk.key] = { field: hit.name };
      used.add(hit.name);
    }
  }
  return out;
}
