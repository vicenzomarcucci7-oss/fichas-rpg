/** Monstro ou chefe de D&D: ND, encontro e bloco de estatísticas. */
import type { DocOf } from "../doc";
import { type CalcPart, type Computed, emptyComputed, field, fmtMod, textField } from "../computed";
import { ABILITIES, AB_SHORT, CR_LIST, CR_XP, SKILLS, XP_BUDGET_2024, abMod, crToNumber, type Ab } from "./data";

export function crProfBonus(cr: number): number {
  if (cr < 5) return 2;
  return 2 + Math.floor((Math.min(cr, 30) - 1) / 4);
}

/** Escolhe o maior ND cujo XP cabe no orçamento do grupo. */
export function crForParty(size: number, level: number, difficulty: "baixa" | "moderada" | "alta") {
  const idx = { baixa: 0, moderada: 1, alta: 2 }[difficulty];
  const perChar = XP_BUDGET_2024[Math.min(20, Math.max(1, level)) - 1][idx];
  const budget = perChar * size;
  let best = "0";
  for (const cr of CR_LIST) if (CR_XP[cr] <= budget) best = cr;
  return { budget, perChar, cr: best };
}

/**
 * ESTIMATIVAS PRÓPRIAS (não são tabelas oficiais) para um ponto de partida por ND.
 * Premissas: crescimento aproximadamente linear de PV e dano, CA e ataque crescendo devagar.
 */
export function estimateByCR(cr: number) {
  const c = Math.max(0, cr);
  return {
    ac: Math.min(19, 13 + Math.floor(c / 4)),
    hp: c < 1 ? Math.max(4, Math.round(c * 60)) : Math.round(15 * c + 60),
    attack: c < 1 ? 3 : Math.min(14, 3 + Math.round(c / 3) + (c >= 1 ? 1 : 0)),
    dpr: c < 1 ? Math.max(2, Math.round(c * 12)) : Math.round(6 * c + 6),
    dc: Math.min(23, 11 + Math.round(c / 3)),
  };
}

export function computeDndMonster(doc: DocOf<"dnd_monster">): Computed {
  const c = emptyComputed("dnd_monster");
  const b = doc.build;
  const ov = doc.overrides;
  let crStr = b.targetCR;
  if (b.mode === "grupo") {
    const r = crForParty(b.party.size, b.party.level, b.party.difficulty);
    crStr = r.cr;
    c.assumptions.push(
      `ND sugerido pelo orçamento de XP de 2024: ${b.party.size} personagens de nível ${b.party.level}, dificuldade ${b.party.difficulty} = ${r.perChar} XP × ${b.party.size} = ${r.budget} XP. Maior ND que cabe: ${r.cr} (${CR_XP[r.cr]} XP).`,
      "Premissa: o monstro enfrenta o grupo sozinho; aliados do monstro consomem o mesmo orçamento.",
    );
    if (b.isBoss) c.assumptions.push("Chefe solo: ações lendárias e resistências lendárias compensam a economia de ações, mas não alteram o XP do ND nesta estimativa.");
  }
  if (!(crStr in CR_XP)) {
    c.issues.push({ level: "erro", field: "targetCR", message: `ND "${crStr}" inválido.` });
    crStr = "1";
  }
  const cr = crToNumber(crStr);
  const pb = crProfBonus(cr);
  const est = estimateByCR(cr);
  c.assumptions.push(
    `CA, PV, ataque, dano por rodada e CD sugeridos são ESTIMATIVAS PRÓPRIAS para ND ${crStr} (não reproduzem tabelas oficiais). Confira no guia do mestre da mesa e ajuste com motivo.`,
  );

  c.title = doc.name || "Criatura sem nome";
  c.subtitle = `${b.size} ${b.creatureType.toLowerCase()}, ${b.alignment.toLowerCase()}${b.isBoss ? " · Chefe" : ""}`;

  const mod = (a: Ab) => abMod(b.abilities[a]);
  for (const a of ABILITIES) c.abilities.push({ key: a.key, label: a.label, score: b.abilities[a.key], mod: mod(a.key), display: fmtMod(mod(a.key)) });

  c.fields["cr"] = textField("cr", "Nível de desafio", `${crStr} (${CR_XP[crStr].toLocaleString("pt-BR")} XP)`, [{ label: "XP por ND", value: CR_XP[crStr], source: "SRD" }], ov);
  c.fields["pb"] = field("pb", "Bônus de proficiência", [{ label: `ND ${crStr}`, value: pb, source: "SRD" }], { overrides: ov, asMod: true });
  c.fields["ac"] = field("ac", "Classe de Armadura", [{ label: `Estimativa para ND ${crStr}`, value: est.ac, source: "Estimativa própria" }], { overrides: ov });
  const conMod = mod("con");
  const hpParts: CalcPart[] = [{ label: `Estimativa para ND ${crStr}`, value: est.hp, source: "Estimativa própria" }];
  if (b.isBoss) hpParts.push({ label: "Chefe solo: +25% (premissa da casa)", value: Math.round(est.hp * 0.25), source: "Premissa" });
  c.fields["hp"] = field("hp", "Pontos de vida", hpParts, { overrides: ov });
  const sizeDie: Record<string, number> = { "Miúdo": 4, "Pequeno": 6, "Médio": 8, "Grande": 10, "Enorme": 12, "Imenso": 20 };
  const die = sizeDie[b.size] ?? 8;
  const hpVal = Number(c.fields["hp"].value) || est.hp;
  const nDice = Math.max(1, Math.round(hpVal / (die / 2 + 0.5 + conMod)));
  c.fields["hitDice"] = textField("hitDice", "Dados de vida", `${nDice}d${die}${conMod ? fmtMod(conMod * nDice) : ""}`, [{ label: `Tamanho ${b.size}: d${die}`, value: die }]);
  c.fields["attack"] = field("attack", "Bônus de ataque sugerido", [{ label: `Estimativa para ND ${crStr}`, value: est.attack, source: "Estimativa própria" }], { overrides: ov, asMod: true });
  c.fields["dpr"] = field("dpr", "Dano por rodada sugerido", [{ label: `Estimativa para ND ${crStr}`, value: est.dpr, source: "Estimativa própria" }], { overrides: ov });
  c.fields["dc"] = field("dc", "CD sugerida", [{ label: `Estimativa para ND ${crStr}`, value: est.dc, source: "Estimativa própria" }], { overrides: ov });
  c.fields["init"] = field("init", "Iniciativa", [{ label: "Destreza", value: mod("dex") }], { overrides: ov, asMod: true });
  c.fields["speed"] = textField("speed", "Deslocamento", b.speed, [], ov);

  for (const a of ABILITIES) {
    const prof = b.saves.includes(a.key);
    const p: CalcPart[] = [{ label: AB_SHORT[a.key], value: mod(a.key) }];
    if (prof) p.push({ label: "Proficiência", value: pb });
    const f = field(`save.${a.key}`, `Resistência de ${a.label}`, p, { overrides: ov, asMod: true });
    c.fields[f.key] = f;
    if (prof) c.saves.push({ key: a.key, label: a.label, attr: a.short, bonus: Number(f.value), display: f.display, grade: "proficiente" });
  }
  for (const sk of b.skills) {
    const s = SKILLS.find((x) => x.key === sk);
    if (!s) continue;
    const f = field(`skill.${sk}`, s.label, [{ label: AB_SHORT[s.ab], value: mod(s.ab) }, { label: "Proficiência", value: pb }], { overrides: ov, asMod: true });
    c.fields[f.key] = f;
    c.skills.push({ key: sk, label: s.label, attr: AB_SHORT[s.ab], bonus: Number(f.value), display: f.display, grade: "proficiente" });
  }
  const passive = 10 + (b.skills.includes("percepcao") ? mod("wis") + pb : mod("wis"));
  c.info.push(
    { label: "Sentidos", value: [b.senses, `Percepção passiva ${passive}`].filter(Boolean).join(", ") },
    { label: "Idiomas", value: b.languages || "—" },
    { label: "Defesas", value: b.defenses || "—" },
  );
  if (b.isBoss) {
    c.info.push({ label: "Ações lendárias", value: b.legendaryPerRound ? `${b.legendaryPerRound} por rodada` : "não definidas" });
    if (!b.legendaryPerRound) c.pending.push({ key: "legendaryPerRound", label: "Ações lendárias", message: "Chefe sem ações lendárias definidas: informe quantas por rodada ou desmarque 'chefe'.", step: "acoes" });
  }
  for (const f of doc.features) {
    c.features.push(f);
    if (f.category === "acao" && /ataque/i.test(f.name + f.text)) {
      // ataques escritos pelo usuário entram no bloco como ações
    }
  }
  if (!doc.features.some((f) => f.category === "acao"))
    c.pending.push({ key: "features", label: "Ações", message: "Adicione pelo menos uma ação (ataque ou habilidade).", step: "acoes" });
  c.resources = [];
  if (b.isBoss && b.legendaryPerRound) c.resources.push({ id: "lendarias", label: "Ações lendárias", max: b.legendaryPerRound, recovery: "Início do turno da criatura" });
  const legRes = doc.features.filter((f) => /resist[êe]ncia lend[áa]ria/i.test(f.name));
  if (legRes.length) c.resources.push({ id: "res-lendaria", label: "Resistência lendária", max: 3, recovery: "Diária (confira o texto)" });
  return c;
}
