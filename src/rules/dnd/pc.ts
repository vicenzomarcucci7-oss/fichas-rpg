/** Cálculos do personagem de D&D 5e (2014 e 2024). Funções puras, usadas no cliente, servidor e PDF. */
import type { DocOf } from "../doc";
import { type Computed, type CalcPart, emptyComputed, field, fmtMod, textField } from "../computed";
import {
  ABILITIES, AB_SHORT, ARMOR_BY_ID, BG_BY_ID, CANTRIPS, CLASS_BY_ID, FEAT_BY_ID, FULL_SLOTS, KNOWN_2014, PACT_SLOTS,
  POINT_BUY_COST, SKILLS, SKILL_BY_KEY, SPECIES_BY_ID, STANDARD_ARRAY, WEAPON_BY_ID, abMod, ftToM, profBonus, rageDamage, rageUses,
  type Ab,
} from "./data";

const SRC = "Regra integrada (SRD)";

export function finalAbilities(doc: DocOf<"dnd_pc">): { scores: Record<Ab, number>; parts: Record<Ab, CalcPart[]> } {
  const b = doc.build;
  const species = SPECIES_BY_ID[b.speciesId];
  const scores = {} as Record<Ab, number>;
  const parts = {} as Record<Ab, CalcPart[]>;
  for (const { key } of ABILITIES) {
    const p: CalcPart[] = [{ label: "Valor base", value: b.baseAbilities[key], source: methodLabel(b.abilityMethod) }];
    if (doc.version === "dnd-5e-2014" && species?.abilityBonus?.[key]) p.push({ label: `Raça (${species.name})`, value: species.abilityBonus[key]!, source: SRC });
    const ob = b.originBonuses[key] ?? 0;
    if (ob) p.push({ label: doc.version === "dnd-5e-2024" ? "Antecedente" : "Bônus de origem escolhido", value: ob, source: "Escolha do jogador" });
    const asi = b.asiBonuses[key] ?? 0;
    if (asi) p.push({ label: "Aumentos de atributo", value: asi, source: "Escolha do jogador" });
    let total = p.reduce((s, x) => s + Number(x.value), 0);
    let cap = 20;
    if (b.classId === "barbaro" && b.level >= 20 && (key === "str" || key === "con")) {
      p.push({ label: "Campeão Primitivo", value: 4, source: SRC });
      total += 4;
      cap = 25;
    }
    if (total > cap) {
      p.push({ label: `Limite máximo (${cap})`, value: cap - total, source: SRC });
      total = cap;
    }
    const ov = doc.overrides[`attr.${key}`];
    scores[key] = ov && typeof ov.value === "number" ? ov.value : total;
    parts[key] = p;
  }
  return { scores, parts };
}

function methodLabel(m: string) {
  return { manual: "Atributos informados", padrao: "Conjunto padrão", compra: "Compra de pontos", rolado: "Rolagem do jogador" }[m] ?? m;
}

export function hpBreakdown(doc: DocOf<"dnd_pc">, conMod: number): { parts: CalcPart[]; missingLevels: number[] } {
  const b = doc.build;
  const cls = CLASS_BY_ID[b.classId];
  const parts: CalcPart[] = [];
  const missing: number[] = [];
  if (!cls) return { parts, missingLevels: [] };
  const hd = cls.hitDie;
  parts.push({ label: `Nível 1: dado de vida máximo (d${hd})`, value: hd, source: SRC });
  if (b.level > 1) {
    if (b.hpMethod === "media") {
      const avg = hd / 2 + 1;
      parts.push({ label: `Níveis 2–${b.level}: média fixa ${avg} × ${b.level - 1}`, value: avg * (b.level - 1), source: "Método da mesa: média" });
    } else {
      let sum = 0;
      for (let lv = 2; lv <= b.level; lv++) {
        const r = b.hpRolls[lv - 2];
        if (r === undefined || r === null) missing.push(lv);
        else sum += Math.min(Math.max(1, r), hd);
      }
      parts.push({ label: `Níveis 2–${b.level}: resultados rolados (${b.hpRolls.slice(0, b.level - 1).join(", ") || "—"})`, value: sum, source: "Rolagens guardadas do jogador" });
    }
  }
  parts.push({ label: `Constituição ${fmtMod(conMod)} × ${b.level} níveis`, value: conMod * b.level, source: "Modificador de CON" });
  const sp = SPECIES_BY_ID[b.speciesId];
  if (sp?.hpPerLevel) parts.push({ label: `${sp.name}: +${sp.hpPerLevel} por nível`, value: sp.hpPerLevel * b.level, source: SRC });
  for (const f of b.feats) {
    const feat = FEAT_BY_ID[f];
    if (feat?.hpPerLevel) parts.push({ label: `Talento ${feat.name}: +${feat.hpPerLevel} por nível`, value: feat.hpPerLevel * b.level, source: SRC });
  }
  return { parts, missingLevels: missing };
}

export function computeDndPc(doc: DocOf<"dnd_pc">): Computed {
  const c = emptyComputed("dnd_pc");
  const b = doc.build;
  const v = doc.version;
  const ov = doc.overrides;
  const cls = CLASS_BY_ID[b.classId];
  const species = SPECIES_BY_ID[b.speciesId];
  const bg = BG_BY_ID[b.backgroundId];
  const pb = profBonus(b.level);

  c.title = doc.name || "Personagem sem nome";
  c.subtitle = [species?.name, cls ? `${cls.name} ${b.level}` : null, b.subclass || null, bg?.name].filter(Boolean).join(" · ");

  // ---- validação de escolhas na ordem de dependência ----
  if (!b.speciesId) c.pending.push({ key: "speciesId", label: v === "dnd-5e-2024" ? "Espécie" : "Raça", message: `Escolha a ${v === "dnd-5e-2024" ? "espécie" : "raça"}.`, step: "origem" });
  else if (!species || !species.versions.includes(v)) c.issues.push({ level: "erro", field: "speciesId", message: `A escolha "${b.speciesId}" não é válida nas regras ${v}. Escolha novamente.` });
  if (!b.classId) c.pending.push({ key: "classId", label: "Classe", message: "Escolha a classe.", step: "classe" });
  else if (!cls) c.issues.push({ level: "erro", field: "classId", message: `Classe "${b.classId}" desconhecida.` });
  if (!b.backgroundId) c.pending.push({ key: "backgroundId", label: "Antecedente", message: "Escolha o antecedente.", step: "origem" });
  else if (!bg || !bg.versions.includes(v)) c.issues.push({ level: "erro", field: "backgroundId", message: `Antecedente inválido para ${v}.` });
  if (cls && b.level >= cls.subclassLevel[v] && !b.subclass)
    c.pending.push({ key: "subclass", label: "Subclasse", message: `No nível ${b.level}, ${cls.name} precisa de subclasse (a partir do nível ${cls.subclassLevel[v]}).`, step: "classe" });
  if (cls && b.subclass && b.level < cls.subclassLevel[v])
    c.issues.push({ level: "aviso", field: "subclass", message: `A subclasse "${b.subclass}" só é obtida no nível ${cls.subclassLevel[v]}; a escolha perdeu validade no nível atual.` });

  // métodos de atributo
  const base = Object.values(b.baseAbilities);
  if (b.abilityMethod === "padrao") {
    const sorted = [...base].sort((x, y) => y - x).join(",");
    if (sorted !== STANDARD_ARRAY.join(",")) c.issues.push({ level: "erro", field: "baseAbilities", message: "Conjunto padrão exige exatamente 15, 14, 13, 12, 10 e 8 distribuídos." });
  } else if (b.abilityMethod === "compra") {
    const cost = base.reduce((s, x) => s + (POINT_BUY_COST[x] ?? 99), 0);
    if (base.some((x) => x < 8 || x > 15)) c.issues.push({ level: "erro", field: "baseAbilities", message: "Compra de pontos: valores entre 8 e 15." });
    else if (cost > 27) c.issues.push({ level: "erro", field: "baseAbilities", message: `Compra de pontos: ${cost} pontos usados (máximo 27).` });
  }
  // bônus de origem (2024: antecedente)
  if (v === "dnd-5e-2024" && bg) {
    const entries = Object.entries(b.originBonuses).filter(([, x]) => x);
    const total = entries.reduce((s, [, x]) => s + (x ?? 0), 0);
    const opts = bg.abilityOptions ?? [];
    const bad = entries.filter(([k]) => !opts.includes(k as Ab));
    const vals = entries.map(([, x]) => x).sort().join(",");
    if (bad.length) c.issues.push({ level: "erro", field: "originBonuses", message: `O antecedente ${bg.name} só permite aumentar ${opts.map((o) => AB_SHORT[o]).join(", ")}.` });
    if (total === 0) c.pending.push({ key: "originBonuses", label: "Aumentos do antecedente", message: `Distribua +2/+1 ou +1/+1/+1 entre ${opts.map((o) => AB_SHORT[o]).join(", ")}.`, step: "atributos" });
    else if (!(vals === "1,2" || vals === "1,1,1")) c.issues.push({ level: "erro", field: "originBonuses", message: "Aumentos do antecedente devem ser +2/+1 ou +1/+1/+1." });
  }
  // ASI
  if (cls) {
    const asiLevels = [4, 8, 12, 16, 19, ...(cls.extraAsi ?? [])].filter((l) => l <= b.level).length;
    const asiTotal = Object.values(b.asiBonuses).reduce((s: number, x) => s + (x ?? 0), 0);
    // talentos que não vêm do antecedente (nem do traço Versátil do humano 2024) consomem um aumento
    const freeFeats = species?.id === "humano" ? 1 : 0;
    const featsFromAsi = Math.max(0, b.feats.filter((f) => f !== bg?.feat).length - freeFeats);
    if (asiTotal + featsFromAsi * 2 > asiLevels * 2)
      c.issues.push({ level: "aviso", field: "asiBonuses", message: `Aumentos/talentos excedem o disponível até o nível ${b.level} (${asiLevels} aumento(s)).` });
  }

  // ---- atributos ----
  const { scores, parts } = finalAbilities(doc);
  for (const a of ABILITIES) {
    const f = field(`attr.${a.key}`, a.label, parts[a.key], { overrides: ov });
    c.fields[`attr.${a.key}`] = f;
    const mod = abMod(scores[a.key]);
    c.abilities.push({ key: a.key, label: a.label, score: scores[a.key], mod, display: fmtMod(mod) });
  }
  const mod = (a: Ab) => abMod(scores[a]);

  c.fields["pb"] = field("pb", "Bônus de proficiência", [{ label: `Nível total ${b.level}`, value: pb, source: "Tabela de progressão (SRD)" }], { overrides: ov, asMod: true });

  // ---- testes de resistência ----
  for (const a of ABILITIES) {
    const prof = !!cls?.saves.includes(a.key);
    const p: CalcPart[] = [{ label: `Modificador de ${a.short}`, value: mod(a.key) }];
    if (prof) p.push({ label: `Proficiência (${cls!.name})`, value: pb, source: SRC });
    const f = field(`save.${a.key}`, `Resistência de ${a.label}`, p, { overrides: ov, asMod: true });
    c.fields[f.key] = f;
    c.saves.push({ key: a.key, label: a.label, attr: a.short, bonus: Number(f.value), display: f.display, grade: prof ? "proficiente" : "" });
  }

  // ---- perícias ----
  const profSkills = new Map<string, string>();
  bg?.skills.forEach((s) => profSkills.set(s, `Antecedente ${bg.name}`));
  species?.skills?.forEach((s) => profSkills.set(s, species.name));
  b.skillChoices.forEach((s) => profSkills.set(s, `Classe ${cls?.name ?? ""}`));
  b.extraSkills.forEach((s) => profSkills.set(s, "Outra fonte (talento/espécie)"));
  if (cls) {
    const list = cls.skillList === "any" ? SKILLS.map((s) => s.key) : cls.skillList;
    const invalid = b.skillChoices.filter((s) => !list.includes(s));
    if (invalid.length) c.issues.push({ level: "erro", field: "skillChoices", message: `Perícias fora da lista de ${cls.name}: ${invalid.map((s) => SKILL_BY_KEY[s]?.label ?? s).join(", ")}.` });
    const dup = b.skillChoices.filter((s) => bg?.skills.includes(s));
    if (dup.length) c.issues.push({ level: "aviso", field: "skillChoices", message: `Perícia repetida com o antecedente: ${dup.map((s) => SKILL_BY_KEY[s]?.label).join(", ")}. Escolha outra.` });
    const remaining = cls.skillCount - b.skillChoices.length;
    if (remaining > 0) c.pending.push({ key: "skillChoices", label: "Perícias da classe", message: `Escolha mais ${remaining} perícia(s) de ${cls.name}.`, step: "pericias" });
    if (remaining < 0) c.issues.push({ level: "erro", field: "skillChoices", message: `${cls.name} permite ${cls.skillCount} perícias; há ${b.skillChoices.length}.` });
  }
  for (const s of SKILLS) {
    const p: CalcPart[] = [{ label: `Modificador de ${AB_SHORT[s.ab]}`, value: mod(s.ab) }];
    const src = profSkills.get(s.key);
    let grade = "";
    if (src) {
      p.push({ label: `Proficiência (${src})`, value: pb, source: src });
      grade = "proficiente";
      if (b.expertise.includes(s.key)) {
        p.push({ label: "Especialização", value: pb });
        grade = "especialista";
      }
    }
    const f = field(`skill.${s.key}`, s.label, p, { overrides: ov, asMod: true });
    c.fields[f.key] = f;
    c.skills.push({ key: s.key, label: s.label, attr: AB_SHORT[s.ab], bonus: Number(f.value), display: f.display, grade });
  }
  c.fields["passive"] = field("passive", "Percepção passiva", [{ label: "Base", value: 10 }, { label: "Bônus de Percepção", value: Number(c.fields["skill.percepcao"].value) }], { overrides: ov });

  // ---- PV ----
  const conMod = mod("con");
  if (cls) {
    const { parts: hp, missingLevels } = hpBreakdown(doc, conMod);
    const pending = missingLevels.length ? `Informe o resultado rolado do dado de vida para o(s) nível(is) ${missingLevels.join(", ")}.` : undefined;
    c.fields["hp"] = field("hp", "Pontos de vida máximos", hp, { overrides: ov, pending, formula: "Dado de vida + CON por nível + bônus" });
    if (pending) c.pending.push({ key: "hpRolls", label: "Vida rolada", message: pending, step: "vida" });
    c.fields["hitDice"] = textField("hitDice", "Dados de vida", `${b.level}d${cls.hitDie}`);
  } else {
    c.fields["hp"] = field("hp", "Pontos de vida máximos", [], { overrides: ov, pending: "Escolha a classe para calcular os PV." });
  }

  // ---- CA ----
  const armor = ARMOR_BY_ID[b.armorId] ?? ARMOR_BY_ID["nenhuma"];
  const acParts: CalcPart[] = [];
  if (armor.id === "nenhuma") {
    if (b.classId === "barbaro") {
      acParts.push({ label: "Defesa sem Armadura (Bárbaro)", value: 10, source: SRC }, { label: "Destreza", value: mod("dex") }, { label: "Constituição", value: conMod });
    } else if (b.classId === "monge" && !b.shield) {
      acParts.push({ label: "Defesa sem Armadura (Monge)", value: 10, source: SRC }, { label: "Destreza", value: mod("dex") }, { label: "Sabedoria", value: mod("wis") });
    } else acParts.push({ label: "Sem armadura", value: 10 }, { label: "Destreza", value: mod("dex") });
  } else {
    acParts.push({ label: `Armadura: ${armor.name}`, value: armor.base, source: SRC });
    const dex = armor.dexCap === null ? mod("dex") : Math.min(mod("dex"), armor.dexCap);
    if (armor.type !== "pesada") acParts.push({ label: armor.dexCap === null ? "Destreza" : `Destreza (máx. ${armor.dexCap})`, value: dex });
    if (cls && !cls.armor.includes(armor.type as never)) c.issues.push({ level: "aviso", field: "armorId", message: `${cls.name} não tem proficiência com armadura ${armor.type}.` });
    if (armor.strReq && scores.str < armor.strReq) c.issues.push({ level: "aviso", field: "armorId", message: `${armor.name} exige Força ${armor.strReq}: deslocamento −3 m.` });
  }
  if (b.shield) {
    acParts.push({ label: "Escudo", value: 2, source: SRC });
    if (cls && !cls.shields) c.issues.push({ level: "aviso", field: "shield", message: `${cls.name} não tem proficiência com escudos.` });
  }
  c.fields["ac"] = field("ac", "Classe de Armadura", acParts, { overrides: ov });

  // ---- iniciativa ----
  const initParts: CalcPart[] = [{ label: "Modificador de Destreza", value: mod("dex") }];
  if (v === "dnd-5e-2024" && (b.feats.includes("alerta") || bg?.feat === "alerta")) initParts.push({ label: "Talento Alerta", value: pb, source: SRC });
  c.fields["init"] = field("init", "Iniciativa", initParts, { overrides: ov, asMod: true });

  // ---- deslocamento ----
  let speedFt = species?.speedFt ?? 30;
  const spParts: CalcPart[] = [{ label: species ? `${species.name}` : "Padrão", value: speedFt, source: SRC }];
  if (b.classId === "barbaro" && b.level >= 5 && armor.type !== "pesada") {
    spParts.push({ label: "Movimento Rápido", value: 10, source: SRC });
    speedFt += 10;
  }
  if (b.classId === "monge" && b.level >= 2 && armor.id === "nenhuma" && !b.shield) {
    const extra = b.level >= 18 ? 30 : b.level >= 14 ? 25 : b.level >= 10 ? 20 : b.level >= 6 ? 15 : 10;
    spParts.push({ label: "Movimento sem Armadura", value: extra, source: SRC });
    speedFt += extra;
  }
  if (armor.strReq && scores.str < armor.strReq) {
    spParts.push({ label: "Armadura pesada sem Força mínima", value: -10 });
    speedFt -= 10;
  }
  const spField = field("speed", "Deslocamento", spParts, { overrides: ov, unit: "pés" });
  spField.display = typeof spField.value === "number" ? ftToM(spField.value) : spField.display;
  c.fields["speed"] = spField;

  // ---- ataques ----
  const isProfWeapon = (wid: string) => {
    const w = WEAPON_BY_ID[wid];
    if (!w || !cls) return false;
    if (w.cat === "simples") return true;
    if (cls.martial) return true;
    if (["ladino", "bardo"].includes(cls.id)) return ["rapieira", "espada-longa", "espada-curta", "cimitarra"].includes(wid) || w.props.includes("acuidade") || w.props.includes("leve");
    if (cls.id === "monge") return w.props.includes("leve") || wid === "espada-curta";
    return false;
  };
  for (const wid of b.weapons) {
    const w = WEAPON_BY_ID[wid];
    if (!w) continue;
    const useDex = w.ranged || (w.props.includes("acuidade") && mod("dex") > mod("str"));
    const ab: Ab = useDex ? "dex" : "str";
    const prof = isProfWeapon(wid);
    const hitParts: CalcPart[] = [{ label: `Modificador de ${AB_SHORT[ab]}`, value: mod(ab) }];
    if (prof) hitParts.push({ label: "Proficiência", value: pb });
    const hit = field(`atk.${wid}.hit`, `Ataque – ${w.name}`, hitParts, { overrides: ov, asMod: true });
    c.fields[hit.key] = hit;
    const dmgMod = mod(ab);
    const notes: string[] = [w.type, ...w.props];
    if (w.versatile) notes.push(`duas mãos: ${w.versatile}${dmgMod ? fmtMod(dmgMod) : ""}`);
    if (b.classId === "barbaro" && ab === "str") notes.push(`Fúria: +${rageDamage(b.level)} de dano`);
    c.attacks.push({ name: w.name, hit: hit.display, damage: `${w.dmg}${dmgMod ? fmtMod(dmgMod) : ""}`, notes: notes.join(", "), source: SRC });
    if (!prof) c.issues.push({ level: "aviso", field: "weapons", message: `Sem proficiência com ${w.name}: o bônus de proficiência não foi somado.` });
  }
  for (const a of b.customAttacks) c.attacks.push({ name: a.name, hit: a.bonus, damage: a.damage, notes: a.notes, source: "Informado manualmente" });
  if (b.classId === "ladino") {
    const dice = Math.ceil(b.level / 2);
    c.attacks.push({ name: "Ataque Furtivo (adicional)", hit: "—", damage: `+${dice}d6`, notes: "Uma vez por turno, com vantagem ou aliado adjacente ao alvo", source: SRC });
  }

  // ---- recursos ----
  const L = b.level;
  const res = (id: string, label: string, max: number, recovery: string) => c.resources.push({ id, label, max, recovery, source: SRC });
  if (cls) {
    if (cls.id === "barbaro") {
      const u = rageUses(L, v);
      if (u !== "ilimitado") res("furia", `Fúria (+${rageDamage(L)} dano)`, u, v === "dnd-5e-2024" ? "1 por descanso curto; todas no longo" : "Descanso longo");
      else c.info.push({ label: "Fúria", value: "Usos ilimitados" });
    }
    if (cls.id === "bardo") res("inspiracao", `Inspiração de Bardo (d${L >= 15 ? 12 : L >= 10 ? 10 : L >= 5 ? 8 : 6})`, Math.max(1, mod("cha")), L >= 5 ? "Descanso curto ou longo" : "Descanso longo");
    if (cls.id === "clerigo" && L >= 2) res("canalizar", "Canalizar Divindade", v === "dnd-5e-2024" ? (L >= 18 ? 4 : L >= 6 ? 3 : 2) : L >= 18 ? 3 : L >= 6 ? 2 : 1, "Descanso curto ou longo");
    if (cls.id === "paladino" && L >= 3) res("canalizar", "Canalizar Divindade", v === "dnd-5e-2024" ? (L >= 11 ? 3 : 2) : 1, "Descanso curto ou longo");
    if (cls.id === "paladino") res("cura-maos", "Cura pelas Mãos (PV)", 5 * L, "Descanso longo");
    if (cls.id === "druida" && L >= 2) res("forma-selvagem", "Forma Selvagem", v === "dnd-5e-2024" ? (L >= 17 ? 4 : L >= 6 ? 3 : 2) : 2, v === "dnd-5e-2024" ? "1 no curto; todas no longo" : "Descanso curto ou longo");
    if (cls.id === "guerreiro") {
      res("folego", "Retomar o Fôlego", v === "dnd-5e-2024" ? (L >= 10 ? 4 : L >= 4 ? 3 : 2) : 1, v === "dnd-5e-2024" ? "1 no curto; todas no longo" : "Descanso curto ou longo");
      if (L >= 2) res("surto", "Surto de Ação", L >= 17 ? 2 : 1, "Descanso curto ou longo");
      if (L >= 9) res("indomavel", "Indomável", L >= 17 ? 3 : L >= 13 ? 2 : 1, "Descanso longo");
    }
    if (cls.id === "monge" && L >= 2) res("foco", v === "dnd-5e-2024" ? "Pontos de Foco" : "Pontos de Ki", L, "Descanso curto ou longo");
    if (cls.id === "feiticeiro" && L >= 2) res("feiticaria", "Pontos de Feitiçaria", L, "Descanso longo");
    if (cls.id === "patrulheiro" && v === "dnd-5e-2024") res("marca", "Marca do Caçador sem espaço", L >= 17 ? 6 : L >= 13 ? 5 : L >= 9 ? 4 : L >= 5 ? 3 : 2, "Descanso longo");
    if (b.speciesId === "golias") res("gigante", "Ancestralidade Gigante", pb, "Descanso longo");
    if (["orc", "draconato"].includes(b.speciesId)) res("especie", b.speciesId === "orc" ? "Explosão de Adrenalina" : "Arma de Sopro", pb, "Descanso longo");
  }

  // ---- conjuração ----
  if (cls && cls.caster !== "none" && cls.castAb) {
    const cab = cls.castAb;
    let casterLevel = 0;
    if (cls.caster === "full") casterLevel = L;
    if (cls.caster === "half") casterLevel = v === "dnd-5e-2024" ? Math.ceil(L / 2) : L >= 2 ? Math.floor(L / 2) : 0;
    const slots = casterLevel > 0 ? (FULL_SLOTS[casterLevel - 1] ?? []).map((t, i) => ({ level: i + 1, total: t })) : [];
    const dc = field("spell.dc", "CD de magia", [{ label: "Base", value: 8 }, { label: "Bônus de proficiência", value: pb }, { label: `Modificador de ${AB_SHORT[cab]}`, value: mod(cab) }], { overrides: ov });
    const atk = field("spell.atk", "Ataque mágico", [{ label: "Bônus de proficiência", value: pb }, { label: `Modificador de ${AB_SHORT[cab]}`, value: mod(cab) }], { overrides: ov, asMod: true });
    c.fields[dc.key] = dc;
    c.fields[atk.key] = atk;
    const sc: Computed["spellcasting"] = { ability: AB_SHORT[cab], dc, attack: atk, slots };
    if (cls.caster === "pact") {
      const [n, lv] = PACT_SLOTS[L - 1];
      sc.pactSlots = { level: lv, total: n };
    }
    const ct = CANTRIPS[cls.id];
    if (ct) {
      const n = L >= 10 ? ct[2] : L >= 4 ? ct[1] : ct[0];
      sc.cantrips = field("spell.cantrips", "Truques conhecidos", [{ label: `Tabela de ${cls.name}, nível ${L}`, value: n, source: SRC }], { overrides: ov });
    }
    // magias preparadas/conhecidas
    if (v === "dnd-5e-2014") {
      let n: number | null = null;
      const parts: CalcPart[] = [];
      if (["clerigo", "druida", "mago"].includes(cls.id)) {
        n = Math.max(1, mod(cab) + L);
        parts.push({ label: `Modificador de ${AB_SHORT[cab]}`, value: mod(cab) }, { label: `Nível de ${cls.name}`, value: L });
      } else if (cls.id === "paladino") {
        n = L >= 2 ? Math.max(1, mod(cab) + Math.floor(L / 2)) : 0;
        parts.push({ label: `Modificador de ${AB_SHORT[cab]}`, value: mod(cab) }, { label: "Metade do nível", value: Math.floor(L / 2) });
      } else if (KNOWN_2014[cls.id]) {
        n = KNOWN_2014[cls.id][L - 1];
        parts.push({ label: `Tabela de magias conhecidas, nível ${L}`, value: n, source: SRC });
      }
      if (n !== null) {
        const f = field("spell.prepared", "Magias preparadas/conhecidas", parts, { overrides: ov });
        if (parts.length > 1 && f.computed !== n) {
          f.computed = n;
          if (!f.override) { f.value = n; f.display = String(n); }
        }
        sc.prepared = f;
      }
    } else {
      const m = doc.manual["spell.prepared"];
      const f = field("spell.prepared", "Magias preparadas", [], { overrides: ov, pending: m ? undefined : "Regra de 2024 ainda não implementada: preencha manualmente conforme a tabela da classe no livro da mesa." });
      if (m) {
        f.manual = m;
        f.value = m.value;
        f.display = m.value;
      } else {
        c.pending.push({ key: "manual.spell.prepared", label: "Magias preparadas (2024)", message: "Campo sem cálculo automático: informe a quantidade e a origem do valor.", step: "magias" });
      }
      sc.prepared = f;
    }
    c.spellcasting = sc;
  }

  // ---- habilidades automáticas ----
  if (cls) {
    for (const f of cls.features.filter((x) => x.level <= L).sort((a, z) => a.level - z.level)) {
      c.features.push({ id: `auto.${cls.id}.${f.level}.${f.name}`, name: `${f.name} (nível ${f.level})`, text: f.text, category: "habilidade", origin: "regra", homebrew: false, approvedAsHouseRule: false, locked: true, auto: true });
    }
  }
  if (species) {
    for (const t of species.traits) {
      if (t.name === "Forma Grande" && L < 5) continue;
      c.features.push({ id: `auto.sp.${t.name}`, name: t.name, text: t.text + (t.name === "Ancestralidade Gigante" && b.giantAncestry ? ` Escolhido: ${b.giantAncestry}.` : ""), category: "traco", origin: "regra", homebrew: false, approvedAsHouseRule: false, locked: true, auto: true });
    }
  }
  if (bg?.feat) {
    const feat = FEAT_BY_ID[bg.feat];
    if (feat && v === "dnd-5e-2024") c.features.push({ id: `auto.feat.${feat.id}`, name: `Talento de origem: ${feat.name}`, text: feat.text, category: "habilidade", origin: "regra", homebrew: false, approvedAsHouseRule: false, locked: true, auto: true });
  }
  for (const fid of b.feats) {
    const feat = FEAT_BY_ID[fid];
    c.features.push({ id: `auto.feat.x.${fid}`, name: `Talento: ${feat?.name ?? fid}`, text: feat?.text ?? "Talento informado pelo jogador (efeitos não calculados automaticamente).", category: "habilidade", origin: feat ? "regra" : "manual", homebrew: false, approvedAsHouseRule: false, locked: true, auto: true });
  }
  c.features.push(...doc.features);

  // info do cabeçalho
  c.info.push(
    { label: "Classe e nível", value: cls ? `${cls.name} ${L}` : "—" },
    { label: v === "dnd-5e-2024" ? "Espécie" : "Raça", value: species?.name ?? "—" },
    { label: "Antecedente", value: bg?.name ?? "—" },
    { label: "Subclasse", value: b.subclass || "—" },
    { label: "Tamanho", value: species?.size ?? "—" },
    { label: "Tendência", value: b.alignment || "—" },
  );
  if (b.speciesId === "golias") c.info.push({ label: "Ancestralidade gigante", value: b.giantAncestry || "não escolhida" });
  if (b.speciesId === "golias" && !b.giantAncestry) c.pending.push({ key: "giantAncestry", label: "Ancestralidade Gigante", message: "Escolha o dom de gigante do Golias.", step: "origem" });
  return c;
}
