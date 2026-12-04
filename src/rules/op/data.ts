/**
 * Ordem Paranormal RPG – dados mecânicos implementados (Livro de Regras, 1ª edição).
 * Somente números e nomes de regras; textos são resumos próprios. Confira sempre no livro da mesa.
 */
export type OpAttr = "agi" | "for" | "int" | "pre" | "vig";
export const OP_ATTRS: { key: OpAttr; label: string; short: string }[] = [
  { key: "agi", label: "Agilidade", short: "AGI" },
  { key: "for", label: "Força", short: "FOR" },
  { key: "int", label: "Intelecto", short: "INT" },
  { key: "pre", label: "Presença", short: "PRE" },
  { key: "vig", label: "Vigor", short: "VIG" },
];
export const OP_ATTR_SHORT = Object.fromEntries(OP_ATTRS.map((a) => [a.key, a.short])) as Record<OpAttr, string>;

export const OP_SKILLS: { key: string; label: string; attr: OpAttr }[] = [
  { key: "acrobacia", label: "Acrobacia", attr: "agi" },
  { key: "adestramento", label: "Adestramento", attr: "pre" },
  { key: "artes", label: "Artes", attr: "pre" },
  { key: "atletismo", label: "Atletismo", attr: "for" },
  { key: "atualidades", label: "Atualidades", attr: "int" },
  { key: "ciencias", label: "Ciências", attr: "int" },
  { key: "crime", label: "Crime", attr: "agi" },
  { key: "diplomacia", label: "Diplomacia", attr: "pre" },
  { key: "enganacao", label: "Enganação", attr: "pre" },
  { key: "fortitude", label: "Fortitude", attr: "vig" },
  { key: "furtividade", label: "Furtividade", attr: "agi" },
  { key: "iniciativa", label: "Iniciativa", attr: "agi" },
  { key: "intimidacao", label: "Intimidação", attr: "pre" },
  { key: "intuicao", label: "Intuição", attr: "pre" },
  { key: "investigacao", label: "Investigação", attr: "int" },
  { key: "luta", label: "Luta", attr: "for" },
  { key: "medicina", label: "Medicina", attr: "int" },
  { key: "ocultismo", label: "Ocultismo", attr: "int" },
  { key: "percepcao", label: "Percepção", attr: "pre" },
  { key: "pilotagem", label: "Pilotagem", attr: "agi" },
  { key: "pontaria", label: "Pontaria", attr: "agi" },
  { key: "profissao", label: "Profissão", attr: "int" },
  { key: "reflexos", label: "Reflexos", attr: "agi" },
  { key: "religiao", label: "Religião", attr: "pre" },
  { key: "sobrevivencia", label: "Sobrevivência", attr: "int" },
  { key: "tatica", label: "Tática", attr: "int" },
  { key: "tecnologia", label: "Tecnologia", attr: "int" },
  { key: "vontade", label: "Vontade", attr: "pre" },
];
export const OP_SKILL_BY_KEY = Object.fromEntries(OP_SKILLS.map((s) => [s.key, s]));

export type OpClass = {
  id: string;
  name: string;
  pv: [number, number]; // inicial (+VIG), por NEX (+VIG)
  pe: [number, number]; // inicial (+PRE), por NEX (+PRE)
  san: [number, number]; // inicial, por NEX
  autoSkills: string[];
  choiceSkills: { key: "lutaOuPontaria" | "fortOuRefl"; options: string[] }[];
  extraSkills: number; // + Intelecto
  gradeIncrease: number; // + Intelecto, em NEX 35% e 70%
  trilhas: string[];
};
export const OP_CLASSES: OpClass[] = [
  { id: "combatente", name: "Combatente", pv: [20, 4], pe: [2, 2], san: [12, 3], autoSkills: [],
    choiceSkills: [{ key: "lutaOuPontaria", options: ["luta", "pontaria"] }, { key: "fortOuRefl", options: ["fortitude", "reflexos"] }],
    extraSkills: 1, gradeIncrease: 2, trilhas: ["Aniquilador", "Comandante de Campo", "Guerreiro", "Operações Especiais", "Tropa de Choque"] },
  { id: "especialista", name: "Especialista", pv: [16, 3], pe: [3, 3], san: [16, 4], autoSkills: [], choiceSkills: [],
    extraSkills: 7, gradeIncrease: 5, trilhas: ["Atirador de Elite", "Infiltrador", "Médico de Campo", "Negociador", "Técnico"] },
  { id: "ocultista", name: "Ocultista", pv: [12, 2], pe: [4, 4], san: [20, 5], autoSkills: ["ocultismo", "vontade"], choiceSkills: [],
    extraSkills: 3, gradeIncrease: 3, trilhas: ["Conduíte", "Flagelado", "Graduado", "Intuitivo", "Lâmina Paranormal"] },
];
export const OP_CLASS_BY_ID = Object.fromEntries(OP_CLASSES.map((c) => [c.id, c]));

/** Origens: duas perícias treinadas cada. Poder de origem fica como campo a preencher com a fonte. */
export const OP_ORIGINS: { id: string; name: string; skills: string[] }[] = [
  { id: "academico", name: "Acadêmico", skills: ["ciencias", "investigacao"] },
  { id: "agente-saude", name: "Agente de Saúde", skills: ["intuicao", "medicina"] },
  { id: "amnesico", name: "Amnésico", skills: [] },
  { id: "artista", name: "Artista", skills: ["artes", "enganacao"] },
  { id: "atleta", name: "Atleta", skills: ["acrobacia", "atletismo"] },
  { id: "chef", name: "Chef", skills: ["fortitude", "profissao"] },
  { id: "criminoso", name: "Criminoso", skills: ["crime", "furtividade"] },
  { id: "cultista-arrependido", name: "Cultista Arrependido", skills: ["ocultismo", "religiao"] },
  { id: "desgarrado", name: "Desgarrado", skills: ["fortitude", "sobrevivencia"] },
  { id: "engenheiro", name: "Engenheiro", skills: ["profissao", "tecnologia"] },
  { id: "executivo", name: "Executivo", skills: ["diplomacia", "profissao"] },
  { id: "investigador", name: "Investigador", skills: ["investigacao", "percepcao"] },
  { id: "lutador", name: "Lutador", skills: ["luta", "reflexos"] },
  { id: "magnata", name: "Magnata", skills: ["diplomacia", "pilotagem"] },
  { id: "mercenario", name: "Mercenário", skills: ["iniciativa", "intimidacao"] },
  { id: "militar", name: "Militar", skills: ["pontaria", "tatica"] },
  { id: "operario", name: "Operário", skills: ["fortitude", "profissao"] },
  { id: "policial", name: "Policial", skills: ["percepcao", "pontaria"] },
  { id: "religioso", name: "Religioso", skills: ["religiao", "vontade"] },
  { id: "servidor-publico", name: "Servidor Público", skills: ["intuicao", "vontade"] },
  { id: "teorico-conspiracao", name: "Teórico da Conspiração", skills: ["investigacao", "ocultismo"] },
  { id: "ti", name: "T.I.", skills: ["investigacao", "tecnologia"] },
  { id: "trabalhador-rural", name: "Trabalhador Rural", skills: ["adestramento", "sobrevivencia"] },
  { id: "trambiqueiro", name: "Trambiqueiro", skills: ["crime", "enganacao"] },
  { id: "universitario", name: "Universitário", skills: ["atualidades", "investigacao"] },
  { id: "vitima", name: "Vítima", skills: ["reflexos", "vontade"] },
  { id: "outra", name: "Outra origem (do livro da mesa)", skills: [] },
];
export const OP_ORIGIN_BY_ID = Object.fromEntries(OP_ORIGINS.map((o) => [o.id, o]));

export const NEX_VALUES = [5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95, 99];
/** Nível de exposição em "passos" (5% = 1, 99% = 20) */
export function nexStep(nex: number): number {
  return nex >= 99 ? 20 : Math.max(1, Math.floor(nex / 5));
}
export const ATTR_INCREASE_NEX = [20, 50, 80, 95];
export const GRADE_BONUS = { treinado: 5, veterano: 10, expert: 15 } as const;
export const RITUAL_CIRCLE_NEX = [5, 25, 55, 85]; // acesso aos círculos 1..4
export const ELEMENTS = { sangue: "Sangue", morte: "Morte", conhecimento: "Conhecimento", energia: "Energia", medo: "Medo" } as const;

export const OP_COVERAGE = {
  base: "Ordem Paranormal RPG – Livro de Regras (1ª ed.): fórmulas mecânicas implementadas; textos de poderes, rituais e equipamentos vêm dos livros da mesa",
  implemented: [
    "Atributos de criação (1 em cada, 4 pontos, um pode ir a 0 por +1 ponto, máximo 3) e aumentos em NEX 20/50/80/95%",
    "PV, PE e Sanidade por classe e NEX; limite de PE por turno; Defesa (10 + AGI + proteção + bônus)",
    "Perícias treinadas por classe e origem, graus Treinado/Veterano/Expert (+5/+10/+15) e limites por NEX",
    "Testes de ataque com Luta (FOR) e Pontaria (AGI); DT de rituais (10 + limite de PE + PRE); acesso a círculos por NEX",
    "Trilhas disponíveis a partir de NEX 10%",
  ],
  pendingManual: [
    "Poderes de origem, de classe e de trilha (texto e efeito vêm do livro: preencha ou cite a fonte)",
    "Regra opcional de Determinação (suplemento Sobrevivendo ao Horror): ativável pela mesa, valores preenchidos manualmente",
    "Estatísticas de ameaças por VD são ESTIMATIVAS próprias, não tabelas oficiais",
  ],
};
