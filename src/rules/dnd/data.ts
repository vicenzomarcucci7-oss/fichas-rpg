/**
 * Base integrada de regras de D&D 5e.
 * Fonte: System Reference Document 5.1 e 5.2 (Wizards of the Coast, licença CC-BY-4.0).
 * Somente dados mecânicos (números, nomes de regras) e resumos escritos para este projeto.
 * Cobertura: ver COVERAGE no final do arquivo.
 */
import type { RuleVersion } from "../doc";

export type Ab = "str" | "dex" | "con" | "int" | "wis" | "cha";
export const ABILITIES: { key: Ab; label: string; short: string }[] = [
  { key: "str", label: "Força", short: "FOR" },
  { key: "dex", label: "Destreza", short: "DES" },
  { key: "con", label: "Constituição", short: "CON" },
  { key: "int", label: "Inteligência", short: "INT" },
  { key: "wis", label: "Sabedoria", short: "SAB" },
  { key: "cha", label: "Carisma", short: "CAR" },
];
export const AB_SHORT: Record<Ab, string> = Object.fromEntries(ABILITIES.map((a) => [a.key, a.short])) as Record<Ab, string>;

export const SKILLS: { key: string; label: string; ab: Ab }[] = [
  { key: "acrobacia", label: "Acrobacia", ab: "dex" },
  { key: "adestrar", label: "Adestrar Animais", ab: "wis" },
  { key: "arcanismo", label: "Arcanismo", ab: "int" },
  { key: "atletismo", label: "Atletismo", ab: "str" },
  { key: "atuacao", label: "Atuação", ab: "cha" },
  { key: "enganacao", label: "Enganação", ab: "cha" },
  { key: "furtividade", label: "Furtividade", ab: "dex" },
  { key: "historia", label: "História", ab: "int" },
  { key: "intimidacao", label: "Intimidação", ab: "cha" },
  { key: "intuicao", label: "Intuição", ab: "wis" },
  { key: "investigacao", label: "Investigação", ab: "int" },
  { key: "medicina", label: "Medicina", ab: "wis" },
  { key: "natureza", label: "Natureza", ab: "int" },
  { key: "percepcao", label: "Percepção", ab: "wis" },
  { key: "persuasao", label: "Persuasão", ab: "cha" },
  { key: "prestidigitacao", label: "Prestidigitação", ab: "dex" },
  { key: "religiao", label: "Religião", ab: "int" },
  { key: "sobrevivencia", label: "Sobrevivência", ab: "wis" },
];
export const SKILL_BY_KEY = Object.fromEntries(SKILLS.map((s) => [s.key, s]));

export type Trait = { name: string; text: string };
export type Species = {
  id: string;
  name: string;
  versions: RuleVersion[];
  speedFt: number;
  size: string;
  /** apenas 2014: bônus fixos de atributo */
  abilityBonus?: Partial<Record<Ab, number>>;
  /** PV extra por nível (ex.: robustez anã) */
  hpPerLevel?: number;
  skills?: string[];
  traits: Trait[];
};

export const SPECIES: Species[] = [
  // ---------- 2024 (SRD 5.2) ----------
  { id: "golias", name: "Golias", versions: ["dnd-5e-2024"], speedFt: 35, size: "Médio",
    traits: [
      { name: "Ancestralidade Gigante", text: "Escolha um dom de gigante (Colina, Fogo, Gelo, Nuvem, Pedra ou Tempestade). Usos iguais ao bônus de proficiência por descanso longo." },
      { name: "Forma Grande", text: "A partir do 5º nível, pode se tornar Grande por 10 minutos como ação bônus (1 vez por descanso longo)." },
      { name: "Constituição Poderosa", text: "Vantagem em testes para encerrar a condição Agarrado e conta como um tamanho maior para capacidade de carga." },
    ] },
  { id: "anao", name: "Anão", versions: ["dnd-5e-2024"], speedFt: 30, size: "Médio", hpPerLevel: 1,
    traits: [
      { name: "Visão no Escuro", text: "36 m (120 pés)." },
      { name: "Resiliência Anã", text: "Resistência a dano de veneno e vantagem contra a condição Envenenado." },
      { name: "Robustez Anã", text: "PV máximos +1 por nível." },
      { name: "Sentido de Pedra", text: "Sensibilidade sísmica em superfícies de pedra (usos = bônus de proficiência)." },
    ] },
  { id: "elfo", name: "Elfo", versions: ["dnd-5e-2024"], speedFt: 30, size: "Médio", skills: [],
    traits: [
      { name: "Visão no Escuro", text: "18 m (60 pés)." },
      { name: "Linhagem Élfica", text: "Escolha uma linhagem (drow, alto elfo, elfo da floresta) com magias próprias." },
      { name: "Ancestralidade Feérica", text: "Vantagem contra a condição Enfeitiçado." },
      { name: "Sentidos Aguçados", text: "Proficiência em Intuição, Percepção ou Sobrevivência (escolha)." },
      { name: "Transe", text: "Descanso longo em 4 horas de meditação." },
    ] },
  { id: "gnomo", name: "Gnomo", versions: ["dnd-5e-2024"], speedFt: 30, size: "Pequeno",
    traits: [
      { name: "Visão no Escuro", text: "18 m (60 pés)." },
      { name: "Astúcia Gnômica", text: "Vantagem em resistências de Inteligência, Sabedoria e Carisma." },
      { name: "Linhagem Gnômica", text: "Escolha gnomo da floresta ou das rochas." },
    ] },
  { id: "halfling", name: "Halfling", versions: ["dnd-5e-2024"], speedFt: 30, size: "Pequeno",
    traits: [
      { name: "Bravura", text: "Vantagem contra a condição Amedrontado." },
      { name: "Agilidade Halfling", text: "Pode atravessar o espaço de criaturas maiores." },
      { name: "Sortudo", text: "Rola novamente resultados 1 no d20." },
      { name: "Furtividade Natural", text: "Pode se esconder atrás de criaturas maiores." },
    ] },
  { id: "humano", name: "Humano", versions: ["dnd-5e-2024"], speedFt: 30, size: "Médio ou Pequeno",
    traits: [
      { name: "Engenhoso", text: "Ganha Inspiração Heroica ao terminar um descanso longo." },
      { name: "Habilidoso", text: "Proficiência em uma perícia à escolha." },
      { name: "Versátil", text: "Ganha um talento de origem à escolha." },
    ] },
  { id: "orc", name: "Orc", versions: ["dnd-5e-2024"], speedFt: 30, size: "Médio",
    traits: [
      { name: "Visão no Escuro", text: "36 m (120 pés)." },
      { name: "Explosão de Adrenalina", text: "Disparada como ação bônus e PV temporários (usos = bônus de proficiência)." },
      { name: "Resistência Implacável", text: "Uma vez por descanso longo, cai para 1 PV em vez de 0." },
    ] },
  { id: "tiefling", name: "Tiefling", versions: ["dnd-5e-2024"], speedFt: 30, size: "Médio ou Pequeno",
    traits: [
      { name: "Visão no Escuro", text: "18 m (60 pés)." },
      { name: "Legado Ínfero", text: "Escolha abissal, ctônico ou infernal; resistência e magias associadas." },
      { name: "Presença Sobrenatural", text: "Conhece o truque Taumaturgia." },
    ] },
  { id: "draconato", name: "Draconato", versions: ["dnd-5e-2024"], speedFt: 30, size: "Médio",
    traits: [
      { name: "Ancestralidade Dracônica", text: "Define o tipo de dano do sopro e da resistência." },
      { name: "Arma de Sopro", text: "Substitui um ataque; usos = bônus de proficiência por descanso longo." },
      { name: "Resistência a Dano", text: "Resistência ao tipo de dano da ancestralidade." },
      { name: "Visão no Escuro", text: "18 m (60 pés)." },
      { name: "Voo Dracônico", text: "No 5º nível, ganha deslocamento de voo temporário." },
    ] },
  // ---------- 2014 (SRD 5.1) ----------
  { id: "anao-colina", name: "Anão da Colina", versions: ["dnd-5e-2014"], speedFt: 25, size: "Médio", abilityBonus: { con: 2, wis: 1 }, hpPerLevel: 1,
    traits: [
      { name: "Visão no Escuro", text: "18 m (60 pés)." },
      { name: "Resiliência Anã", text: "Vantagem contra veneno e resistência a dano de veneno." },
      { name: "Tenacidade Anã", text: "PV máximos +1 por nível." },
    ] },
  { id: "alto-elfo", name: "Alto Elfo", versions: ["dnd-5e-2014"], speedFt: 30, size: "Médio", abilityBonus: { dex: 2, int: 1 }, skills: ["percepcao"],
    traits: [
      { name: "Visão no Escuro", text: "18 m (60 pés)." },
      { name: "Ancestralidade Feérica", text: "Vantagem contra encantamento; magia não o faz dormir." },
      { name: "Transe", text: "Descanso longo em 4 horas." },
      { name: "Truque", text: "Um truque da lista de mago (Inteligência)." },
    ] },
  { id: "halfling-pes-leves", name: "Halfling Pés-Leves", versions: ["dnd-5e-2014"], speedFt: 25, size: "Pequeno", abilityBonus: { dex: 2, cha: 1 },
    traits: [
      { name: "Sortudo", text: "Rola novamente 1 natural no d20." },
      { name: "Bravura", text: "Vantagem contra ficar amedrontado." },
      { name: "Furtividade Natural", text: "Pode se esconder atrás de criaturas maiores." },
    ] },
  { id: "humano-2014", name: "Humano", versions: ["dnd-5e-2014"], speedFt: 30, size: "Médio", abilityBonus: { str: 1, dex: 1, con: 1, int: 1, wis: 1, cha: 1 }, traits: [] },
  { id: "draconato-2014", name: "Draconato", versions: ["dnd-5e-2014"], speedFt: 30, size: "Médio", abilityBonus: { str: 2, cha: 1 },
    traits: [
      { name: "Ancestral Dracônico", text: "Define arma de sopro e resistência." },
      { name: "Arma de Sopro", text: "2d6 de dano (aumenta nos níveis 6, 11 e 16); 1 vez por descanso curto." },
    ] },
  { id: "gnomo-rochas", name: "Gnomo das Rochas", versions: ["dnd-5e-2014"], speedFt: 25, size: "Pequeno", abilityBonus: { int: 2, con: 1 },
    traits: [
      { name: "Visão no Escuro", text: "18 m (60 pés)." },
      { name: "Esperteza Gnômica", text: "Vantagem em resistências de INT, SAB e CAR contra magia." },
    ] },
  { id: "meio-elfo", name: "Meio-Elfo", versions: ["dnd-5e-2014"], speedFt: 30, size: "Médio", abilityBonus: { cha: 2 },
    traits: [
      { name: "Versatilidade em Perícias", text: "Proficiência em duas perícias à escolha. +1 em dois outros atributos (informe nos bônus de origem)." },
    ] },
  { id: "meio-orc", name: "Meio-Orc", versions: ["dnd-5e-2014"], speedFt: 30, size: "Médio", abilityBonus: { str: 2, con: 1 }, skills: ["intimidacao"],
    traits: [
      { name: "Resistência Implacável", text: "Uma vez por descanso longo, cai para 1 PV em vez de 0." },
      { name: "Ataques Selvagens", text: "Em acerto crítico corpo a corpo, rola um dado de dano extra." },
    ] },
  { id: "tiefling-2014", name: "Tiefling", versions: ["dnd-5e-2014"], speedFt: 30, size: "Médio", abilityBonus: { cha: 2, int: 1 },
    traits: [
      { name: "Resistência Infernal", text: "Resistência a dano de fogo." },
      { name: "Legado Infernal", text: "Truque Taumaturgia; magias adicionais nos níveis 3 e 5." },
    ] },
];

export type Feat = { id: string; name: string; text: string; hpPerLevel?: number; initiativePB?: boolean; skills?: number };
export const FEATS: Feat[] = [
  { id: "robusto", name: "Robusto", text: "PV máximos aumentam em 2 por nível.", hpPerLevel: 2 },
  { id: "alerta", name: "Alerta", text: "(2024) Soma o bônus de proficiência à iniciativa e pode trocar iniciativa com aliado.", initiativePB: true },
  { id: "atacante-selvagem", name: "Atacante Selvagem", text: "Uma vez por turno, rola o dano de uma arma duas vezes e usa o maior." },
  { id: "iniciado-magia", name: "Iniciado em Magia", text: "Dois truques e uma magia de 1º círculo de uma lista escolhida." },
  { id: "habilidoso", name: "Habilidoso", text: "Proficiência em três perícias ou ferramentas.", skills: 3 },
];

export type Background = {
  id: string;
  name: string;
  versions: RuleVersion[];
  abilityOptions?: Ab[]; // 2024: três atributos para +2/+1 ou +1/+1/+1
  skills: string[];
  feat?: string;
  tool?: string;
};
export const BACKGROUNDS: Background[] = [
  { id: "acolito", name: "Acólito", versions: ["dnd-5e-2024", "dnd-5e-2014"], abilityOptions: ["int", "wis", "cha"], skills: ["intuicao", "religiao"], feat: "iniciado-magia", tool: "Suprimentos de caligrafia" },
  { id: "criminoso", name: "Criminoso", versions: ["dnd-5e-2024", "dnd-5e-2014"], abilityOptions: ["dex", "con", "int"], skills: ["prestidigitacao", "furtividade"], feat: "alerta", tool: "Ferramentas de ladrão" },
  { id: "sabio", name: "Sábio", versions: ["dnd-5e-2024", "dnd-5e-2014"], abilityOptions: ["con", "int", "wis"], skills: ["arcanismo", "historia"], feat: "iniciado-magia", tool: "Suprimentos de caligrafia" },
  { id: "soldado", name: "Soldado", versions: ["dnd-5e-2024", "dnd-5e-2014"], abilityOptions: ["str", "dex", "con"], skills: ["atletismo", "intimidacao"], feat: "atacante-selvagem", tool: "Jogo (um tipo)" },
  { id: "outro", name: "Outro antecedente (do livro da mesa)", versions: ["dnd-5e-2024", "dnd-5e-2014"], abilityOptions: ["str", "dex", "con", "int", "wis", "cha"], skills: [] },
];

export type ArmorType = "leve" | "media" | "pesada" | "nenhuma";
export type Armor = { id: string; name: string; type: ArmorType; base: number; dexCap: number | null; strReq?: number };
export const ARMORS: Armor[] = [
  { id: "nenhuma", name: "Sem armadura", type: "nenhuma", base: 10, dexCap: null },
  { id: "acolchoada", name: "Acolchoada", type: "leve", base: 11, dexCap: null },
  { id: "couro", name: "Couro", type: "leve", base: 11, dexCap: null },
  { id: "couro-batido", name: "Couro batido", type: "leve", base: 12, dexCap: null },
  { id: "gibao-peles", name: "Gibão de peles", type: "media", base: 12, dexCap: 2 },
  { id: "camisao-malha", name: "Camisão de malha", type: "media", base: 13, dexCap: 2 },
  { id: "brunea", name: "Brunea", type: "media", base: 14, dexCap: 2 },
  { id: "peitoral", name: "Peitoral", type: "media", base: 14, dexCap: 2 },
  { id: "meia-armadura", name: "Meia-armadura", type: "media", base: 15, dexCap: 2 },
  { id: "cota-aneis", name: "Cota de anéis", type: "pesada", base: 14, dexCap: 0 },
  { id: "cota-malha", name: "Cota de malha", type: "pesada", base: 16, dexCap: 0, strReq: 13 },
  { id: "cota-talas", name: "Cota de talas", type: "pesada", base: 17, dexCap: 0, strReq: 15 },
  { id: "placas", name: "Placas", type: "pesada", base: 18, dexCap: 0, strReq: 15 },
];

export type Weapon = { id: string; name: string; cat: "simples" | "marcial"; ranged: boolean; dmg: string; type: string; props: string[]; versatile?: string };
export const WEAPONS: Weapon[] = [
  { id: "adaga", name: "Adaga", cat: "simples", ranged: false, dmg: "1d4", type: "perfurante", props: ["acuidade", "leve", "arremesso"] },
  { id: "azagaia", name: "Azagaia", cat: "simples", ranged: false, dmg: "1d6", type: "perfurante", props: ["arremesso"] },
  { id: "bordao", name: "Bordão", cat: "simples", ranged: false, dmg: "1d6", type: "concussão", props: ["versátil"], versatile: "1d8" },
  { id: "clava", name: "Clava", cat: "simples", ranged: false, dmg: "1d4", type: "concussão", props: ["leve"] },
  { id: "lanca", name: "Lança", cat: "simples", ranged: false, dmg: "1d6", type: "perfurante", props: ["arremesso", "versátil"], versatile: "1d8" },
  { id: "maca", name: "Maça", cat: "simples", ranged: false, dmg: "1d6", type: "concussão", props: [] },
  { id: "machadinha", name: "Machadinha", cat: "simples", ranged: false, dmg: "1d6", type: "cortante", props: ["leve", "arremesso"] },
  { id: "besta-leve", name: "Besta leve", cat: "simples", ranged: true, dmg: "1d8", type: "perfurante", props: ["munição", "recarga"] },
  { id: "arco-curto", name: "Arco curto", cat: "simples", ranged: true, dmg: "1d6", type: "perfurante", props: ["munição", "duas mãos"] },
  { id: "espada-longa", name: "Espada longa", cat: "marcial", ranged: false, dmg: "1d8", type: "cortante", props: ["versátil"], versatile: "1d10" },
  { id: "espada-curta", name: "Espada curta", cat: "marcial", ranged: false, dmg: "1d6", type: "perfurante", props: ["acuidade", "leve"] },
  { id: "cimitarra", name: "Cimitarra", cat: "marcial", ranged: false, dmg: "1d6", type: "cortante", props: ["acuidade", "leve"] },
  { id: "rapieira", name: "Rapieira", cat: "marcial", ranged: false, dmg: "1d8", type: "perfurante", props: ["acuidade"] },
  { id: "machado-batalha", name: "Machado de batalha", cat: "marcial", ranged: false, dmg: "1d8", type: "cortante", props: ["versátil"], versatile: "1d10" },
  { id: "martelo-guerra", name: "Martelo de guerra", cat: "marcial", ranged: false, dmg: "1d8", type: "concussão", props: ["versátil"], versatile: "1d10" },
  { id: "machado-grande", name: "Machado grande", cat: "marcial", ranged: false, dmg: "1d12", type: "cortante", props: ["pesada", "duas mãos"] },
  { id: "espada-grande", name: "Espada grande", cat: "marcial", ranged: false, dmg: "2d6", type: "cortante", props: ["pesada", "duas mãos"] },
  { id: "malho", name: "Malho", cat: "marcial", ranged: false, dmg: "2d6", type: "concussão", props: ["pesada", "duas mãos"] },
  { id: "alabarda", name: "Alabarda", cat: "marcial", ranged: false, dmg: "1d10", type: "cortante", props: ["pesada", "alcance", "duas mãos"] },
  { id: "arco-longo", name: "Arco longo", cat: "marcial", ranged: true, dmg: "1d8", type: "perfurante", props: ["munição", "pesada", "duas mãos"] },
  { id: "besta-pesada", name: "Besta pesada", cat: "marcial", ranged: true, dmg: "1d10", type: "perfurante", props: ["munição", "pesada", "recarga", "duas mãos"] },
];

export type Caster = "none" | "full" | "half" | "pact";
export type ClassFeature = { level: number; name: string; text: string };
export type DndClass = {
  id: string;
  name: string;
  hitDie: number;
  saves: Ab[];
  skillCount: number;
  skillList: string[] | "any";
  armor: ArmorType[];
  shields: boolean;
  martial: boolean;
  caster: Caster;
  castAb?: Ab;
  subclassLevel: Record<RuleVersion, number>;
  subclasses: string[];
  features: ClassFeature[];
  /** níveis de aumento de atributo além dos padrões */
  extraAsi?: number[];
};

const ASI = (lv: number): ClassFeature => ({ level: lv, name: "Aumento de Atributo / Talento", text: "Aumente atributos ou escolha um talento (registre em 'Aumentos de atributo')." });
const STD_ASI = [4, 8, 12, 16, 19].map(ASI);

export const CLASSES: DndClass[] = [
  { id: "barbaro", name: "Bárbaro", hitDie: 12, saves: ["str", "con"], skillCount: 2, skillList: ["adestrar", "atletismo", "intimidacao", "natureza", "percepcao", "sobrevivencia"], armor: ["leve", "media"], shields: true, martial: true, caster: "none", subclassLevel: { "dnd-5e-2024": 3, "dnd-5e-2014": 3, "op-1": 0 }, subclasses: ["Caminho do Berserker (SRD)"],
    features: [
      { level: 1, name: "Fúria", text: "Ação bônus: vantagem em testes e resistências de Força, bônus de dano de Fúria em ataques com Força, resistência a dano concussão/cortante/perfurante. Não conjura magias." },
      { level: 1, name: "Defesa sem Armadura", text: "Sem armadura, CA = 10 + DES + CON (pode usar escudo)." },
      { level: 1, name: "Maestria em Armas", text: "(2024) Usa as propriedades de maestria de armas escolhidas." },
      { level: 2, name: "Sentido do Perigo", text: "Vantagem em resistências de Destreza se não estiver Incapacitado." },
      { level: 2, name: "Ataque Descuidado", text: "Vantagem em ataques com Força neste turno; ataques contra você têm vantagem." },
      { level: 3, name: "Conhecimento Primitivo", text: "(2024) Proficiência extra e uso de Força em certas perícias durante a Fúria." },
      { level: 5, name: "Ataque Extra", text: "Ataca duas vezes ao usar a ação Atacar." },
      { level: 5, name: "Movimento Rápido", text: "+3 m (10 pés) de deslocamento sem armadura pesada." },
      { level: 7, name: "Instinto Selvagem", text: "Vantagem em iniciativa." },
      { level: 9, name: "Golpe Brutal / Crítico Brutal", text: "Efeitos extras ao usar Ataque Descuidado (2024) ou dado extra no crítico (2014)." },
      { level: 11, name: "Fúria Implacável", text: "Ao cair a 0 PV em Fúria, resistência de CON para ficar com PV." },
      { level: 15, name: "Fúria Persistente", text: "A Fúria só termina se você escolher ou ficar inconsciente." },
      { level: 18, name: "Poder Indomável", text: "Testes de Força abaixo do valor de Força usam o valor." },
      { level: 20, name: "Campeão Primitivo", text: "+4 em Força e Constituição (máximo 25)." },
      ...STD_ASI,
    ] },
  { id: "bardo", name: "Bardo", hitDie: 8, saves: ["dex", "cha"], skillCount: 3, skillList: "any", armor: ["leve"], shields: false, martial: false, caster: "full", castAb: "cha", subclassLevel: { "dnd-5e-2024": 3, "dnd-5e-2014": 3, "op-1": 0 }, subclasses: ["Colégio do Conhecimento (SRD)"],
    features: [
      { level: 1, name: "Inspiração de Bardo", text: "Concede um dado de inspiração (d6; d8 no 5º, d10 no 10º, d12 no 15º). Usos = modificador de Carisma." },
      { level: 1, name: "Conjuração", text: "Conjurador completo; atributo Carisma." },
      { level: 2, name: "Especialização", text: "Dobra a proficiência em perícias escolhidas." },
      { level: 2, name: "Pau para Toda Obra", text: "Metade da proficiência em testes sem proficiência." },
      { level: 5, name: "Fonte de Inspiração", text: "Recupera Inspiração de Bardo em descanso curto." },
      { level: 10, name: "Segredos Mágicos", text: "Aprende magias de outras listas." },
      ...STD_ASI,
    ] },
  { id: "clerigo", name: "Clérigo", hitDie: 8, saves: ["wis", "cha"], skillCount: 2, skillList: ["historia", "intuicao", "medicina", "persuasao", "religiao"], armor: ["leve", "media"], shields: true, martial: false, caster: "full", castAb: "wis", subclassLevel: { "dnd-5e-2024": 3, "dnd-5e-2014": 1, "op-1": 0 }, subclasses: ["Domínio da Vida (SRD)"],
    features: [
      { level: 1, name: "Conjuração", text: "Conjurador completo; atributo Sabedoria." },
      { level: 2, name: "Canalizar Divindade", text: "Usos por descanso: veja recursos." },
      { level: 5, name: "Golpe/Destruir Mortos-Vivos", text: "Expulsar Mortos-Vivos aprimorado." },
      { level: 10, name: "Intervenção Divina", text: "Pede auxílio direto da divindade." },
      ...STD_ASI,
    ] },
  { id: "druida", name: "Druida", hitDie: 8, saves: ["int", "wis"], skillCount: 2, skillList: ["arcanismo", "adestrar", "intuicao", "medicina", "natureza", "percepcao", "religiao", "sobrevivencia"], armor: ["leve", "media"], shields: true, martial: false, caster: "full", castAb: "wis", subclassLevel: { "dnd-5e-2024": 3, "dnd-5e-2014": 2, "op-1": 0 }, subclasses: ["Círculo da Terra (SRD)"],
    features: [
      { level: 1, name: "Conjuração", text: "Conjurador completo; atributo Sabedoria." },
      { level: 1, name: "Druídico", text: "Idioma secreto dos druidas." },
      { level: 2, name: "Forma Selvagem", text: "Assume a forma de uma fera. Usos: veja recursos." },
      ...STD_ASI,
    ] },
  { id: "guerreiro", name: "Guerreiro", hitDie: 10, saves: ["str", "con"], skillCount: 2, skillList: ["acrobacia", "adestrar", "atletismo", "historia", "intuicao", "intimidacao", "percepcao", "persuasao", "sobrevivencia"], armor: ["leve", "media", "pesada"], shields: true, martial: true, caster: "none", subclassLevel: { "dnd-5e-2024": 3, "dnd-5e-2014": 3, "op-1": 0 }, subclasses: ["Campeão (SRD)"], extraAsi: [6, 14],
    features: [
      { level: 1, name: "Estilo de Luta", text: "Escolha um estilo de luta (ex.: Duelismo, Arma Grande, Combate com Duas Armas)." },
      { level: 1, name: "Retomar o Fôlego", text: "Ação bônus: recupera 1d10 + nível de guerreiro em PV." },
      { level: 2, name: "Surto de Ação", text: "Uma ação adicional no turno (2 usos a partir do 17º)." },
      { level: 5, name: "Ataque Extra", text: "Ataca duas vezes (três no 11º, quatro no 20º)." },
      { level: 9, name: "Indomável", text: "Rola novamente uma resistência falha." },
      ASI(6), ASI(14), ...STD_ASI,
    ] },
  { id: "monge", name: "Monge", hitDie: 8, saves: ["str", "dex"], skillCount: 2, skillList: ["acrobacia", "atletismo", "historia", "intuicao", "religiao", "furtividade"], armor: [], shields: false, martial: false, caster: "none", subclassLevel: { "dnd-5e-2024": 3, "dnd-5e-2014": 3, "op-1": 0 }, subclasses: ["Caminho da Mão Aberta (SRD)"],
    features: [
      { level: 1, name: "Artes Marciais", text: "Dado de artes marciais (d6; d8 no 5º, d10 no 11º, d12 no 17º em 2024)." },
      { level: 1, name: "Defesa sem Armadura", text: "Sem armadura e sem escudo, CA = 10 + DES + SAB." },
      { level: 2, name: "Foco / Ki", text: "Pontos iguais ao nível de monge." },
      { level: 2, name: "Movimento sem Armadura", text: "Deslocamento extra sem armadura." },
      { level: 5, name: "Ataque Extra", text: "Ataca duas vezes." },
      ...STD_ASI,
    ] },
  { id: "paladino", name: "Paladino", hitDie: 10, saves: ["wis", "cha"], skillCount: 2, skillList: ["atletismo", "intuicao", "intimidacao", "medicina", "persuasao", "religiao"], armor: ["leve", "media", "pesada"], shields: true, martial: true, caster: "half", castAb: "cha", subclassLevel: { "dnd-5e-2024": 3, "dnd-5e-2014": 3, "op-1": 0 }, subclasses: ["Juramento de Devoção (SRD)"],
    features: [
      { level: 1, name: "Cura pelas Mãos", text: "Reserva de cura igual a 5 × nível de paladino." },
      { level: 2, name: "Estilo de Luta", text: "Escolha um estilo de luta." },
      { level: 2, name: "Destruição Divina", text: "Gasta espaço de magia para dano radiante extra." },
      { level: 5, name: "Ataque Extra", text: "Ataca duas vezes." },
      { level: 6, name: "Aura de Proteção", text: "Aliados próximos somam seu Carisma às resistências." },
      ...STD_ASI,
    ] },
  { id: "patrulheiro", name: "Patrulheiro", hitDie: 10, saves: ["str", "dex"], skillCount: 3, skillList: ["adestrar", "atletismo", "intuicao", "investigacao", "natureza", "percepcao", "furtividade", "sobrevivencia"], armor: ["leve", "media"], shields: true, martial: true, caster: "half", castAb: "wis", subclassLevel: { "dnd-5e-2024": 3, "dnd-5e-2014": 3, "op-1": 0 }, subclasses: ["Caçador (SRD)"],
    features: [
      { level: 1, name: "Inimigo Favorito", text: "(2024) Marca do Caçador sem gastar espaço; (2014) vantagem para rastrear inimigos escolhidos." },
      { level: 2, name: "Estilo de Luta", text: "Escolha um estilo de luta." },
      { level: 5, name: "Ataque Extra", text: "Ataca duas vezes." },
      ...STD_ASI,
    ] },
  { id: "ladino", name: "Ladino", hitDie: 8, saves: ["dex", "int"], skillCount: 4, skillList: ["acrobacia", "atletismo", "enganacao", "intuicao", "intimidacao", "investigacao", "percepcao", "atuacao", "persuasao", "prestidigitacao", "furtividade"], armor: ["leve"], shields: false, martial: false, caster: "none", subclassLevel: { "dnd-5e-2024": 3, "dnd-5e-2014": 3, "op-1": 0 }, subclasses: ["Ladrão (SRD)"], extraAsi: [10],
    features: [
      { level: 1, name: "Especialização", text: "Dobra a proficiência em duas perícias." },
      { level: 1, name: "Ataque Furtivo", text: "Dano extra uma vez por turno (dados em 'Ataques')." },
      { level: 2, name: "Ação Ardilosa", text: "Disparada, Desengajar ou Esconder como ação bônus." },
      { level: 5, name: "Esquiva Sobrenatural", text: "Reação para reduzir à metade o dano de um ataque." },
      { level: 7, name: "Evasão", text: "Sem dano em resistência de DES bem-sucedida contra área." },
      ASI(10), ...STD_ASI,
    ] },
  { id: "feiticeiro", name: "Feiticeiro", hitDie: 6, saves: ["con", "cha"], skillCount: 2, skillList: ["arcanismo", "enganacao", "intuicao", "intimidacao", "persuasao", "religiao"], armor: [], shields: false, martial: false, caster: "full", castAb: "cha", subclassLevel: { "dnd-5e-2024": 3, "dnd-5e-2014": 1, "op-1": 0 }, subclasses: ["Feitiçaria Dracônica (SRD)"],
    features: [
      { level: 1, name: "Conjuração", text: "Conjurador completo; atributo Carisma." },
      { level: 2, name: "Fonte de Magia", text: "Pontos de feitiçaria iguais ao nível." },
      { level: 2, name: "Metamagia", text: "Altera magias gastando pontos de feitiçaria." },
      ...STD_ASI,
    ] },
  { id: "bruxo", name: "Bruxo", hitDie: 8, saves: ["wis", "cha"], skillCount: 2, skillList: ["arcanismo", "enganacao", "historia", "intimidacao", "investigacao", "natureza", "religiao"], armor: ["leve"], shields: false, martial: false, caster: "pact", castAb: "cha", subclassLevel: { "dnd-5e-2024": 3, "dnd-5e-2014": 1, "op-1": 0 }, subclasses: ["Patrono Ínfero (SRD)"],
    features: [
      { level: 1, name: "Magia de Pacto", text: "Espaços de pacto recuperados em descanso curto; atributo Carisma." },
      { level: 1, name: "Invocações Místicas", text: "Escolha invocações conforme o nível." },
      ...STD_ASI,
    ] },
  { id: "mago", name: "Mago", hitDie: 6, saves: ["int", "wis"], skillCount: 2, skillList: ["arcanismo", "historia", "intuicao", "investigacao", "medicina", "natureza", "religiao"], armor: [], shields: false, martial: false, caster: "full", castAb: "int", subclassLevel: { "dnd-5e-2024": 3, "dnd-5e-2014": 2, "op-1": 0 }, subclasses: ["Evocador (SRD)"],
    features: [
      { level: 1, name: "Conjuração", text: "Conjurador completo; atributo Inteligência; grimório." },
      { level: 1, name: "Recuperação Arcana", text: "Recupera espaços somando até metade do nível (arredondado para cima) após descanso curto." },
      ...STD_ASI,
    ] },
];

export const CLASS_BY_ID = Object.fromEntries(CLASSES.map((c) => [c.id, c]));
export const SPECIES_BY_ID = Object.fromEntries(SPECIES.map((s) => [s.id, s]));
export const BG_BY_ID = Object.fromEntries(BACKGROUNDS.map((b) => [b.id, b]));
export const ARMOR_BY_ID = Object.fromEntries(ARMORS.map((a) => [a.id, a]));
export const WEAPON_BY_ID = Object.fromEntries(WEAPONS.map((w) => [w.id, w]));
export const FEAT_BY_ID = Object.fromEntries(FEATS.map((f) => [f.id, f]));

/** Espaços de magia de conjurador completo por nível (1º..9º círculo) */
export const FULL_SLOTS: number[][] = [
  [2], [3], [4, 2], [4, 3], [4, 3, 2], [4, 3, 3], [4, 3, 3, 1], [4, 3, 3, 2], [4, 3, 3, 3, 1], [4, 3, 3, 3, 2],
  [4, 3, 3, 3, 2, 1], [4, 3, 3, 3, 2, 1], [4, 3, 3, 3, 2, 1, 1], [4, 3, 3, 3, 2, 1, 1], [4, 3, 3, 3, 2, 1, 1, 1], [4, 3, 3, 3, 2, 1, 1, 1],
  [4, 3, 3, 3, 2, 1, 1, 1, 1], [4, 3, 3, 3, 3, 1, 1, 1, 1], [4, 3, 3, 3, 3, 2, 1, 1, 1], [4, 3, 3, 3, 3, 2, 2, 1, 1],
];
/** Magia de pacto: [quantidade, círculo] por nível de bruxo */
export const PACT_SLOTS: [number, number][] = [
  [1, 1], [2, 1], [2, 2], [2, 2], [2, 3], [2, 3], [2, 4], [2, 4], [2, 5], [2, 5],
  [3, 5], [3, 5], [3, 5], [3, 5], [3, 5], [3, 5], [4, 5], [4, 5], [4, 5], [4, 5],
];
export const CANTRIPS: Record<string, [number, number, number]> = {
  bardo: [2, 3, 4], clerigo: [3, 4, 5], druida: [2, 3, 4], feiticeiro: [4, 5, 6], bruxo: [2, 3, 4], mago: [3, 4, 5],
};
/** 2014: magias conhecidas (tabelas das classes) */
export const KNOWN_2014: Record<string, number[]> = {
  bardo: [4, 5, 6, 7, 8, 9, 10, 11, 12, 14, 15, 15, 16, 18, 19, 19, 20, 22, 22, 22],
  feiticeiro: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 12, 13, 13, 14, 14, 15, 15, 15, 15],
  bruxo: [2, 3, 4, 5, 6, 7, 8, 9, 10, 10, 11, 11, 12, 12, 13, 13, 14, 14, 15, 15],
  patrulheiro: [0, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11],
};

export const STANDARD_ARRAY = [15, 14, 13, 12, 10, 8];
export const POINT_BUY_COST: Record<number, number> = { 8: 0, 9: 1, 10: 2, 11: 3, 12: 4, 13: 5, 14: 7, 15: 9 };

export function profBonus(level: number): number {
  return 2 + Math.floor((Math.max(1, level) - 1) / 4);
}
export function abMod(score: number): number {
  return Math.floor((score - 10) / 2);
}
export function ftToM(ft: number): string {
  const m = (ft / 5) * 1.5;
  return `${m.toLocaleString("pt-BR")} m (${ft} pés)`;
}

/** Progressão de recursos por classe e versão */
export function rageUses(level: number, v: RuleVersion): number | "ilimitado" {
  if (v === "dnd-5e-2014") {
    if (level >= 20) return "ilimitado";
    return level >= 17 ? 6 : level >= 12 ? 5 : level >= 6 ? 4 : level >= 3 ? 3 : 2;
  }
  return level >= 17 ? 6 : level >= 12 ? 5 : level >= 6 ? 4 : level >= 3 ? 3 : 2;
}
export function rageDamage(level: number): number {
  return level >= 16 ? 4 : level >= 9 ? 3 : 2;
}

/** Tabelas de monstros: XP por ND (SRD) */
export const CR_XP: Record<string, number> = {
  "0": 10, "1/8": 25, "1/4": 50, "1/2": 100, "1": 200, "2": 450, "3": 700, "4": 1100, "5": 1800, "6": 2300, "7": 2900, "8": 3900,
  "9": 5000, "10": 5900, "11": 7200, "12": 8400, "13": 10000, "14": 11500, "15": 13000, "16": 15000, "17": 18000, "18": 20000,
  "19": 22000, "20": 25000, "21": 33000, "22": 41000, "23": 50000, "24": 62000, "25": 75000, "26": 90000, "27": 105000,
  "28": 120000, "29": 135000, "30": 155000,
};
/** Ordem crescente explícita (chaves numéricas de objetos JS são reordenadas) */
export const CR_LIST = ["0", "1/8", "1/4", "1/2", ...Array.from({ length: 30 }, (_, i) => String(i + 1))];
export function crToNumber(cr: string): number {
  if (cr.includes("/")) {
    const [a, b] = cr.split("/").map(Number);
    return a / b;
  }
  return Number(cr);
}
/** Orçamento de XP por personagem (regras de 2024): [baixa, moderada, alta] por nível 1..20 */
export const XP_BUDGET_2024: [number, number, number][] = [
  [50, 75, 100], [100, 150, 200], [150, 225, 400], [250, 375, 500], [500, 750, 1100], [600, 1000, 1400], [750, 1300, 1700],
  [1000, 1700, 2100], [1300, 2000, 2600], [1600, 2300, 3100], [1900, 2900, 4100], [2200, 3700, 4700], [2600, 4200, 5400],
  [2900, 4900, 6200], [3300, 5400, 7800], [3800, 6100, 9800], [4500, 7200, 11700], [5000, 8700, 14200], [5500, 10700, 17200],
  [6400, 13200, 22000],
];

export const COVERAGE = {
  base: "Base integrada: SRD 5.1 e SRD 5.2 (CC-BY-4.0) – dados mecânicos e resumos próprios",
  implemented: [
    "Modificadores, bônus de proficiência, perícias (proficiência e especialização), testes de resistência",
    "PV por classe, nível, Constituição, robustez anã e talento Robusto; método média ou vida rolada (resultados guardados)",
    "CA por armadura (leve/média/pesada), escudo, Defesa sem Armadura (bárbaro e monge)",
    "Iniciativa (incluindo Alerta 2024), deslocamento por espécie/raça e Movimento Rápido",
    "Ataques e dano de armas da tabela integrada, acuidade, distância e proficiência",
    "Recursos: Fúria, Inspiração de Bardo, Canalizar Divindade, Forma Selvagem, Retomar o Fôlego, Surto de Ação, Foco/Ki, Cura pelas Mãos, Pontos de Feitiçaria",
    "Conjuração: CD, bônus de ataque mágico, espaços (completo, meio-conjurador 2014/2024 e pacto), truques; magias conhecidas/preparadas em 2014",
    "Monstros: XP por ND, orçamento de encontro 2024 e bônus de proficiência por ND",
  ],
  pendingManual: [
    "Quantidade de magias preparadas nas regras de 2024 (preencher manualmente)",
    "Efeitos de subclasses e talentos fora da lista integrada",
    "Estatísticas de monstros (CA, PV, ataque, dano) são ESTIMATIVAS próprias, não tabelas oficiais",
  ],
};
