/**
 * Provedor de DEMONSTRAÇÃO (AI_PROVIDER=demo): respostas SIMULADAS e determinísticas,
 * usadas para testar o fluxo sem chave de IA. Toda resposta é marcada como simulada na interface.
 */
import type { SheetKind } from "@/rules/doc";
import type { AiFeature, GenerateResult, ReviewResult, SuggestResult } from "./schemas";

type Src = { id: string; content: string };
export type GenInput = { kind: SheetKind; request: string; reference: string | null; level?: number | null; nex?: number | null; vd?: number | null; cr?: string | null; element?: string | null; threatType?: string | null; sources: Src[] };

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

function archetype(text: string): "espadachim" | "conjurador" | "arqueiro" | "furia" | "astuto" {
  const t = norm(text);
  if (/espada|samurai|zoro|katana|espadachim|lamina/.test(t)) return "espadachim";
  if (/magi|mago|bruxa|feitic|ocult|ritual/.test(t)) return "conjurador";
  if (/arco|arqueir|flecha|atirador/.test(t)) return "arqueiro";
  if (/furia|berserk|golias|brutamonte|barbar/.test(t)) return "furia";
  return "astuto";
}

function cite(sources: Src[], words: string[]): string[] {
  const hit = sources.find((s) => words.some((w) => norm(s.content).includes(norm(w))));
  return hit ? [hit.id] : [];
}

const feat = (f: Partial<AiFeature> & { name: string; text: string }): AiFeature => ({
  category: "habilidade", homebrew: false, cost: null, duration: null, limits: null, recovery: null, sourceIds: [], ...f,
});

export function demoGenerate(inp: GenInput): GenerateResult {
  const a = archetype(`${inp.request} ${inp.reference ?? ""}`);
  const ref = inp.reference ?? "Criação original";
  const isZoro = /zoro/i.test(`${inp.request} ${inp.reference}`);
  const base = { needsClarification: null, isRealPerson: false, conflicts: [] as GenerateResult["conflicts"] };
  const swordSrc = cite(inp.sources, ["espada", "estilo de luta"]);
  if (inp.kind === "dnd_pc") {
    const cls = { espadachim: "guerreiro", conjurador: "mago", arqueiro: "patrulheiro", furia: "barbaro", astuto: "ladino" }[a];
    const prio: Record<string, string[]> = {
      guerreiro: ["str", "con", "dex", "wis", "cha", "int"], mago: ["int", "con", "dex", "wis", "cha", "str"], patrulheiro: ["dex", "wis", "con", "str", "int", "cha"],
      barbaro: ["str", "con", "dex", "wis", "cha", "int"], ladino: ["dex", "int", "con", "wis", "cha", "str"],
    };
    const arr = [15, 14, 13, 12, 10, 8];
    const abil = Object.fromEntries(prio[cls].map((k, i) => [k, arr[i]])) as Record<string, number>;
    const skills: Record<string, string[]> = { guerreiro: ["percepcao", "sobrevivencia"], mago: ["arcanismo", "investigacao"], patrulheiro: ["percepcao", "furtividade", "sobrevivencia"], barbaro: ["percepcao", "sobrevivencia"], ladino: ["acrobacia", "enganacao", "percepcao", "investigacao"] };
    const features: AiFeature[] = [];
    if (cls === "guerreiro") features.push(feat({ name: "Estilo de Luta: Duelismo", text: "+2 de dano com arma corpo a corpo empunhada em uma mão, sem outra arma.", sourceIds: swordSrc }));
    if (isZoro) features.push(feat({ name: "Estilo das Três Espadas (Santoryu)", text: "Uma vez por descanso curto, ao acertar com a espada longa, pode fazer um ataque adicional com a segunda lâmina.", homebrew: true, cost: "Nenhum", duration: "Instantânea", limits: "1 vez por descanso curto; requer três espadas empunhadas/carregadas", recovery: "Descanso curto", sourceIds: cite(inp.sources, ["tres laminas", "três lâminas"]) }));
    return {
      ...base,
      summary: `[SIMULADO] Proposta de ${cls} nível ${inp.level ?? 1} inspirada em ${ref}.`,
      name: inp.reference ?? "Herói sem nome",
      concept: isZoro ? "Espadachim errante que busca se tornar o maior de todos, com disciplina férrea e péssimo senso de direção." : `Personagem inspirado em: ${inp.request}`,
      appearance: isZoro ? "Cabelo verde curto, faixa na cabeça, três espadas na cintura, cicatriz no peito." : "",
      build: {
        level: inp.level ?? 1, speciesId: "humano", classId: cls, subclass: cls === "guerreiro" ? "Campeão (SRD)" : null, backgroundId: "soldado",
        baseAbilities: abil as GenerateResult["build"] extends never ? never : { str: number; dex: number; con: number; int: number; wis: number; cha: number },
        originBonuses: { str: 2, con: 1, dex: null, int: null, wis: null, cha: null },
        skillChoices: skills[cls], weapons: cls === "guerreiro" || cls === "barbaro" ? ["espada-longa", "espada-curta"] : cls === "patrulheiro" ? ["arco-longo", "espada-curta"] : ["adaga"],
        armorId: cls === "guerreiro" ? "camisao-malha" : "couro", shield: false, equipment: isZoro ? "Três espadas (uma espada longa e duas espadas curtas), faixa, garrafa de saquê." : "Equipamento de aventureiro", alignment: "Neutro",
      } as GenerateResult["build"],
      features,
      adaptation: isZoro
        ? [
            { trait: "Carregar três espadas", result: "Visual: três espadas no equipamento; mecanicamente ataca com uma espada longa", kind: "narrativa", homebrew: false },
            { trait: "Estilo de três espadas", result: "Habilidade homebrew 'Estilo das Três Espadas' (ataque extra limitado) – exige aprovação como regra da casa", kind: "mecanica", homebrew: true },
            { trait: "Força sobre-humana e resistência", result: "Força e Constituição como atributos mais altos; classe Guerreiro", kind: "mecanica", homebrew: false },
            { trait: "Péssimo senso de direção", result: "Traço de personalidade, sem efeito mecânico", kind: "narrativa", homebrew: false },
          ]
        : [{ trait: "Conceito do pedido", result: `Classe ${cls} escolhida pelo arquétipo`, kind: "mecanica", homebrew: false }],
    };
  }
  if (inp.kind === "op_agent") {
    const cls = { espadachim: "combatente", conjurador: "ocultista", arqueiro: "especialista", furia: "combatente", astuto: "especialista" }[a];
    const nex = inp.nex ?? 5;
    const attrs = cls === "combatente" ? { agi: 2, for: 3, int: 1, pre: 1, vig: 2 } : cls === "ocultista" ? { agi: 1, for: 0, int: 3, pre: 3, vig: 1 } : { agi: 3, for: 1, int: 2, pre: 1, vig: 1 };
    const trained = cls === "combatente" ? ["atletismo", "iniciativa"] : cls === "ocultista" ? ["investigacao", "percepcao", "ciencias", "intuicao", "religiao", "atualidades"] : ["pontaria", "furtividade", "percepcao", "investigacao", "tecnologia", "reflexos", "iniciativa", "atletismo", "crime"];
    return {
      ...base,
      summary: `[SIMULADO] Agente ${cls} com NEX ${nex}% inspirado em ${ref}.`,
      name: inp.reference ?? "Agente sem nome",
      concept: isZoro ? "Espadachim recrutado pela Ordem após sobreviver a um ataque paranormal, ainda se perde nos corredores da base." : `Agente inspirado em: ${inp.request}`,
      appearance: isZoro ? "Cabelo verde, três katanas em uma bolsa de equipamento esportivo." : "",
      build: {
        nex, classId: cls, originId: cls === "combatente" ? "lutador" : cls === "ocultista" ? "academico" : "investigador",
        trilha: nex >= 10 ? (cls === "combatente" ? "Guerreiro" : cls === "ocultista" ? "Graduado" : "Atirador de Elite") : null,
        attributes: attrs, lutaOuPontaria: cls === "combatente" ? "luta" : null, fortOuRefl: cls === "combatente" ? "fortitude" : null,
        trainedSkills: trained, protection: cls === "combatente" ? "leve" : "nenhuma",
        attacks: isZoro || a === "espadachim" ? [{ name: "Katana", skill: "luta", damage: "1d10", critical: "19", range: "corpo a corpo" }] : [{ name: "Pistola", skill: "pontaria", damage: "1d12", critical: "18", range: "curto" }],
        equipment: isZoro ? "Três katanas, kit de primeiros socorros, lanterna." : "Kit de investigação",
      },
      features: isZoro ? [feat({ name: "Três Lâminas", text: "Uma vez por cena, ao acertar um ataque com katana, causa +1d10 de dano adicional.", homebrew: true, cost: "2 PE", duration: "Instantânea", limits: "1 vez por cena", recovery: "Cena seguinte", category: "poder" })] : [],
      adaptation: isZoro
        ? [
            { trait: "Três espadas", result: "Três katanas no inventário; ataque usa uma katana (Luta)", kind: "narrativa", homebrew: false },
            { trait: "Mestre espadachim", result: "Classe Combatente, trilha Guerreiro, Força 3", kind: "mecanica", homebrew: false },
            { trait: "Técnica de três espadas", result: "Poder homebrew 'Três Lâminas' (requer aprovação)", kind: "mecanica", homebrew: true },
          ]
        : [{ trait: "Conceito", result: `Classe ${cls}`, kind: "mecanica", homebrew: false }],
    };
  }
  if (inp.kind === "dnd_monster") {
    return {
      ...base,
      summary: `[SIMULADO] Monstro de ND ${inp.cr ?? "calculado pelo grupo"} inspirado em ${ref}.`,
      name: inp.reference ?? "Horror da Caverna",
      concept: "Predador territorial que embosca aventureiros.",
      appearance: "Couraça de pedra e olhos de brasa.",
      build: { targetCR: inp.cr ?? null, size: "Grande", creatureType: "Monstruosidade", alignment: "Neutro", abilities: { str: 19, dex: 12, con: 17, int: 5, wis: 13, cha: 8 }, saves: ["con"], skills: ["percepcao"], speed: "12 m, escalada 9 m", senses: "Visão no escuro 18 m", languages: "—", defenses: "Resistência a dano de veneno", isBoss: true, legendaryPerRound: 2 },
      features: [
        feat({ name: "Mordida", text: "Ataque corpo a corpo: alcance 1,5 m, um alvo. Dano perfurante.", category: "acao" }),
        feat({ name: "Ataques Múltiplos", text: "Faz dois ataques de Mordida.", category: "acao" }),
        feat({ name: "Investida", text: "Move-se até metade do deslocamento sem provocar ataques.", category: "acao_lendaria" }),
      ],
      adaptation: [], conflicts: [],
    };
  }
  return {
    ...base,
    summary: `[SIMULADO] Ameaça de VD ${inp.vd ?? 20} inspirada em ${ref}.`,
    name: inp.reference ?? (inp.element === "sangue" ? "Carcaça Rubra" : "Ameaça sem nome"),
    concept: "Criatura formada por emoções violentas que persegue quem a teme.",
    appearance: "Massa de carne pulsante com dentes em lugares errados.",
    build: { threatType: (inp.threatType as "criatura" | "humano") ?? "criatura", vd: inp.vd ?? 20, element: (inp.element as "sangue") ?? "sangue", size: "Grande", attributes: { agi: 2, for: 4, int: 1, pre: 3, vig: 4 }, speed: "12 m", senses: "Percepção às cegas", resistances: "Balístico 5, Sangue 10", vulnerabilities: "Morte", presenceEnabled: true, enigma: "A criatura não cruza uma linha desenhada com o sangue de quem ela matou." },
    features: [
      feat({ name: "Garras", text: "Teste de ataque (Luta). Dano de corte + Sangue.", category: "acao" }),
      feat({ name: "Frenesi Rubro", text: "Ao sofrer dano, recebe +5 em testes de ataque até o fim do próximo turno.", category: "habilidade" }),
    ],
    adaptation: [], conflicts: [],
  };
}

export function demoSuggest(kind: SheetKind, context: string, sources: Src[]): SuggestResult {
  const a = archetype(context);
  const isZoro = /zoro/i.test(context);
  const fs: AiFeature[] = [];
  if (kind.startsWith("dnd")) {
    if (a === "espadachim") fs.push(feat({ name: "Golpe de Duas Lâminas", text: "Ao usar a ação Atacar com uma espada longa, pode fazer um ataque com a espada curta como ação bônus (combate com duas armas).", category: "acao_bonus", sourceIds: cite(sources, ["duas armas"]) }));
    if (isZoro) fs.push(feat({ name: "Corte Leão (homebrew)", text: "Uma vez por descanso curto, avança 3 m e faz um ataque com vantagem.", homebrew: true, cost: "Ação", duration: "Instantânea", limits: "1/descanso curto", recovery: "Descanso curto" }));
    if (!fs.length) fs.push(feat({ name: "Instinto de Sobrevivência", text: "Vantagem em testes de Sabedoria (Percepção) para evitar emboscadas.", homebrew: true, limits: "Sempre ativa", recovery: "—" }));
  } else {
    fs.push(feat({ name: isZoro ? "Disciplina da Lâmina" : "Reflexo Treinado", text: "Uma vez por cena, gaste 2 PE para somar +5 em um teste de Luta.", category: "poder", homebrew: true, cost: "2 PE", duration: "Instantânea", limits: "1 vez por cena", recovery: "Cena" }));
  }
  return { summary: "[SIMULADO] Sugestões de habilidades (atributos e escolhas confirmadas foram preservados).", features: fs, adaptation: isZoro ? [{ trait: "Técnicas de espada", result: "Habilidades sugeridas", kind: "mecanica", homebrew: true }] : [] };
}

export function demoReview(f: { name: string; text: string; category: string; homebrew: boolean }): ReviewResult {
  const problems: string[] = [];
  if (!/vez|cena|descanso|turno/i.test(f.text)) problems.push("Não define limite de uso ou recuperação.");
  if (/ataque (extra|adicional)/i.test(f.text) && !f.homebrew) problems.push("Ataque extra precisa de regra verificável ou aprovação como regra da casa.");
  return {
    summary: "[SIMULADO] Revisão da habilidade com custo, duração, limites e recuperação explícitos.",
    feature: { name: f.name, text: f.text, category: f.category as AiFeature["category"], homebrew: f.homebrew || problems.length > 0, cost: "1 ação", duration: "Instantânea", limits: "1 vez por descanso curto/cena", recovery: "Descanso curto (D&D) ou cena (OP)", sourceIds: [] },
    problems,
  };
}
