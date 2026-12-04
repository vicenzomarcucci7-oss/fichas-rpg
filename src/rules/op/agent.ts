/** Cálculos do agente de Ordem Paranormal. */
import type { DocOf } from "../doc";
import { type CalcPart, type Computed, emptyComputed, field, fmtMod, textField } from "../computed";
import {
  ATTR_INCREASE_NEX, GRADE_BONUS, NEX_VALUES, OP_ATTRS, OP_ATTR_SHORT, OP_CLASS_BY_ID, OP_ORIGIN_BY_ID, OP_SKILLS, OP_SKILL_BY_KEY,
  RITUAL_CIRCLE_NEX, nexStep, type OpAttr,
} from "./data";

const SRC = "Regra implementada (Ordem Paranormal, Livro de Regras)";

export function diceExpr(attr: number, bonus: number): string {
  const dice = attr <= 0 ? "2d20 (pega o menor)" : `${attr}d20`;
  return bonus ? `${dice}${fmtMod(bonus)}` : dice;
}

export function opFinalAttrs(doc: DocOf<"op_agent">): Record<OpAttr, number> {
  const out = { ...doc.build.attributes };
  for (const a of doc.build.attrIncreases) out[a] += 1;
  for (const a of OP_ATTRS) {
    const ov = doc.overrides[`attr.${a.key}`];
    if (ov && typeof ov.value === "number") out[a.key] = ov.value;
  }
  return out;
}

export function computeOpAgent(doc: DocOf<"op_agent">): Computed {
  const c = emptyComputed("op_agent");
  const b = doc.build;
  const ov = doc.overrides;
  const cls = OP_CLASS_BY_ID[b.classId];
  const origin = OP_ORIGIN_BY_ID[b.originId];
  const step = nexStep(b.nex);

  c.title = doc.name || "Agente sem nome";
  c.subtitle = [cls?.name, `NEX ${b.nex}%`, b.trilha || null, origin?.name].filter(Boolean).join(" · ");

  if (!NEX_VALUES.includes(b.nex)) c.issues.push({ level: "erro", field: "nex", message: `NEX ${b.nex}% não é um valor válido (5%, 10%, …, 95%, 99%).` });
  if (!b.originId) c.pending.push({ key: "originId", label: "Origem", message: "Escolha a origem.", step: "origem" });
  if (!b.classId) c.pending.push({ key: "classId", label: "Classe", message: "Escolha a classe.", step: "classe" });
  if (cls && b.nex >= 10 && !b.trilha) c.pending.push({ key: "trilha", label: "Trilha", message: `Com NEX ${b.nex}%, escolha a trilha de ${cls.name}.`, step: "classe" });
  if (b.trilha && b.nex < 10) c.issues.push({ level: "aviso", field: "trilha", message: "Trilha só é obtida a partir de NEX 10%: a escolha perdeu validade." });
  if (cls && b.trilha && !cls.trilhas.includes(b.trilha) && !b.trilha.startsWith("Outra"))
    c.issues.push({ level: "aviso", field: "trilha", message: `A trilha "${b.trilha}" não pertence a ${cls.name} na lista integrada. Confirme no livro ou ajuste.` });

  // ---- atributos ----
  const base = b.attributes;
  if (b.attrMethod === "criacao") {
    const vals = Object.values(base);
    const zeros = vals.filter((x) => x === 0).length;
    const spent = vals.reduce((s, x) => s + (x - 1), 0); // cada atributo começa em 1
    const allowed = 4 + Math.min(zeros, 1);
    if (zeros > 1) c.issues.push({ level: "erro", field: "attributes", message: "Apenas um atributo pode ser reduzido a 0." });
    if (vals.some((x) => x > 3)) c.issues.push({ level: "erro", field: "attributes", message: "Na criação, o valor máximo de um atributo é 3." });
    if (spent > 4) c.issues.push({ level: "erro", field: "attributes", message: `Pontos de atributo excedidos: ${spent + (zeros ? 1 : 0)} de ${allowed}.` });
    else if (spent < 4) c.pending.push({ key: "attributes", label: "Atributos", message: `Distribua ${4 - spent} ponto(s) de atributo restante(s).`, step: "atributos" });
  }
  const allowedInc = ATTR_INCREASE_NEX.filter((n) => b.nex >= n).length;
  if (b.attrIncreases.length > allowedInc) c.issues.push({ level: "erro", field: "attrIncreases", message: `NEX ${b.nex}% permite ${allowedInc} aumento(s) de atributo; há ${b.attrIncreases.length}.` });
  else if (b.attrIncreases.length < allowedInc)
    c.pending.push({ key: "attrIncreases", label: "Aumento de atributo", message: `Escolha ${allowedInc - b.attrIncreases.length} aumento(s) de atributo (NEX ${ATTR_INCREASE_NEX.filter((n) => b.nex >= n).join("%, ")}%).`, step: "atributos" });
  const attrs = opFinalAttrs(doc);
  for (const a of OP_ATTRS) {
    const inc = b.attrIncreases.filter((x) => x === a.key).length;
    const p: CalcPart[] = [{ label: b.attrMethod === "criacao" ? "Distribuição de criação" : "Valor informado", value: base[a.key] }];
    if (inc) p.push({ label: "Aumentos por NEX", value: inc, source: SRC });
    const f = field(`attr.${a.key}`, a.label, p, { overrides: ov });
    c.fields[f.key] = f;
    c.abilities.push({ key: a.key, label: a.label, score: attrs[a.key], mod: attrs[a.key], display: String(attrs[a.key]) });
  }
  if (Object.values(attrs).some((x) => x > 5)) c.issues.push({ level: "aviso", field: "attrIncreases", message: "Atributo acima de 5 (limite usual)." });

  // ---- PV / PE / SAN ----
  if (cls) {
    const extra = step - 1;
    const pv: CalcPart[] = [
      { label: `${cls.name}: PV iniciais`, value: cls.pv[0], source: SRC },
      { label: "Vigor (inicial)", value: attrs.vig },
    ];
    if (extra) pv.push({ label: `+${cls.pv[1]} + VIG por NEX acima de 5% (× ${extra})`, value: (cls.pv[1] + attrs.vig) * extra, source: SRC });
    c.fields["pv"] = field("pv", "Pontos de Vida", pv, { overrides: ov });
    const pe: CalcPart[] = [
      { label: `${cls.name}: PE iniciais`, value: cls.pe[0], source: SRC },
      { label: "Presença (inicial)", value: attrs.pre },
    ];
    if (extra) pe.push({ label: `+${cls.pe[1]} + PRE por NEX acima de 5% (× ${extra})`, value: (cls.pe[1] + attrs.pre) * extra, source: SRC });
    c.fields["pe"] = field("pe", "Pontos de Esforço", pe, { overrides: ov });
    const san: CalcPart[] = [{ label: `${cls.name}: Sanidade inicial`, value: cls.san[0], source: SRC }];
    if (extra) san.push({ label: `+${cls.san[1]} por NEX acima de 5% (× ${extra})`, value: cls.san[1] * extra, source: SRC });
    c.fields["san"] = field("san", "Sanidade", san, { overrides: ov });
  } else {
    for (const [k, l] of [["pv", "Pontos de Vida"], ["pe", "Pontos de Esforço"], ["san", "Sanidade"]] as const)
      c.fields[k] = field(k, l, [], { overrides: ov, pending: "Escolha a classe." });
  }
  c.fields["peLimit"] = field("peLimit", "Limite de PE por turno", [{ label: `NEX ${b.nex}%`, value: step, source: SRC }], { overrides: ov });
  const defParts: CalcPart[] = [{ label: "Base", value: 10 }, { label: "Agilidade", value: attrs.agi }];
  if (b.protection === "leve") defParts.push({ label: "Proteção leve", value: 5, source: SRC });
  if (b.protection === "pesada") defParts.push({ label: "Proteção pesada", value: 10, source: SRC });
  if (b.defenseBonus) defParts.push({ label: "Outros bônus informados", value: b.defenseBonus, source: "Informado" });
  c.fields["defesa"] = field("defesa", "Defesa", defParts, { overrides: ov });
  c.fields["deslocamento"] = textField("deslocamento", "Deslocamento", "9 m", [{ label: "Padrão humano", value: 9, source: SRC }], ov);
  c.fields["carga"] = field("carga", "Capacidade de carga (espaços)", [{ label: "5 × Força", value: Math.max(2, attrs.for * 5), source: SRC }], { overrides: ov });

  // ---- perícias ----
  const trained = new Map<string, string>();
  (origin?.skills ?? []).forEach((s) => trained.set(s, `Origem ${origin!.name}`));
  b.originSkillsCustom.forEach((s) => trained.set(s, "Origem (escolha)"));
  if (origin && origin.skills.length === 0 && b.originSkillsCustom.length < 2)
    c.pending.push({ key: "originSkillsCustom", label: "Perícias da origem", message: `A origem ${origin.name} exige escolher 2 perícias (conforme o livro/mestre).`, step: "pericias" });
  if (cls) {
    cls.autoSkills.forEach((s) => trained.set(s, cls.name));
    for (const ch of cls.choiceSkills) {
      const v = b.classChoices[ch.key];
      if (v && ch.options.includes(v)) trained.set(v, cls.name);
      else c.pending.push({ key: `classChoices.${ch.key}`, label: "Perícia da classe", message: `Escolha entre ${ch.options.map((o) => OP_SKILL_BY_KEY[o].label).join(" ou ")}.`, step: "pericias" });
    }
    const expected = cls.extraSkills + attrs.int;
    b.trainedSkills.forEach((s) => trained.set(s, `${cls.name} (escolha)`));
    const diff = expected - b.trainedSkills.length;
    if (diff > 0) c.pending.push({ key: "trainedSkills", label: "Perícias treinadas", message: `Escolha mais ${diff} perícia(s) treinada(s) (${cls.extraSkills} + Intelecto ${attrs.int}).`, step: "pericias" });
    if (diff < 0) c.issues.push({ level: "erro", field: "trainedSkills", message: `Perícias treinadas excedidas: ${b.trainedSkills.length} de ${expected}.` });
    const overlap = b.trainedSkills.filter((s) => origin?.skills.includes(s) || cls.autoSkills.includes(s));
    if (overlap.length) c.issues.push({ level: "aviso", field: "trainedSkills", message: `Perícia repetida (já treinada por origem/classe): ${overlap.map((s) => OP_SKILL_BY_KEY[s]?.label).join(", ")}.` });
    // graus
    const gradeAllowance = cls.gradeIncrease + attrs.int;
    if (b.nex < 35 && b.veteranSkills.length) c.issues.push({ level: "aviso", field: "veteranSkills", message: "Grau Veterano só a partir de NEX 35%: escolhas perderam validade." });
    if (b.nex < 70 && b.expertSkills.length) c.issues.push({ level: "aviso", field: "expertSkills", message: "Grau Expert só a partir de NEX 70%: escolhas perderam validade." });
    if (b.nex >= 35 && b.veteranSkills.length < gradeAllowance)
      c.pending.push({ key: "veteranSkills", label: "Grau Veterano", message: `NEX 35%: promova ${gradeAllowance - b.veteranSkills.length} perícia(s) treinada(s) a Veterano (${cls.gradeIncrease} + INT).`, step: "pericias" });
    if (b.veteranSkills.length > gradeAllowance) c.issues.push({ level: "erro", field: "veteranSkills", message: `Máximo de ${gradeAllowance} perícias Veterano.` });
    if (b.nex >= 70 && b.expertSkills.length < gradeAllowance)
      c.pending.push({ key: "expertSkills", label: "Grau Expert", message: `NEX 70%: promova ${gradeAllowance - b.expertSkills.length} perícia(s) Veterano a Expert.`, step: "pericias" });
    const notTrainedVet = b.veteranSkills.filter((s) => !trained.has(s));
    if (notTrainedVet.length) c.issues.push({ level: "erro", field: "veteranSkills", message: `Só perícias treinadas podem ser Veterano: ${notTrainedVet.join(", ")}.` });
  }
  for (const s of OP_SKILLS) {
    let grade = "";
    let bonus = 0;
    const src = trained.get(s.key);
    if (src) {
      grade = "treinado";
      bonus = GRADE_BONUS.treinado;
      if (b.nex >= 35 && b.veteranSkills.includes(s.key)) { grade = "veterano"; bonus = GRADE_BONUS.veterano; }
      if (b.nex >= 70 && b.expertSkills.includes(s.key)) { grade = "expert"; bonus = GRADE_BONUS.expert; }
    }
    const parts: CalcPart[] = grade ? [{ label: `Grau ${grade} (${src})`, value: bonus, source: SRC }] : [{ label: "Não treinada", value: 0 }];
    const f = field(`skill.${s.key}`, s.label, parts, { overrides: ov, asMod: true });
    c.fields[f.key] = f;
    const bn = Number(f.value);
    c.skills.push({ key: s.key, label: s.label, attr: OP_ATTR_SHORT[s.attr], bonus: bn, display: diceExpr(attrs[s.attr], bn), grade });
  }
  // ---- ataques ----
  for (const a of b.attacks) {
    const sk = OP_SKILL_BY_KEY[a.skill];
    const sline = c.skills.find((x) => x.key === a.skill)!;
    c.attacks.push({ name: a.name, hit: diceExpr(attrs[sk.attr], sline.bonus), damage: a.damage, notes: [a.critical ? `crítico ${a.critical}` : "", a.range, a.notes].filter(Boolean).join(", "), source: `${sk.label} (${OP_ATTR_SHORT[sk.attr]})` });
  }
  // ---- rituais ----
  const circles = RITUAL_CIRCLE_NEX.filter((n) => b.nex >= n).length;
  const dt = field("ritualDT", "DT de rituais", [{ label: "Base", value: 10 }, { label: "Limite de PE", value: step }, { label: "Presença", value: attrs.pre }], { overrides: ov });
  c.fields["ritualDT"] = dt;
  const rituals = doc.features.filter((f) => f.category === "ritual");
  if (b.classId === "ocultista" || rituals.length) {
    c.info.push({ label: "Círculos de ritual acessíveis", value: `${circles}º círculo (NEX ${b.nex}%)` });
    const over = rituals.filter((r) => (r.level ?? 1) > circles);
    if (over.length) c.issues.push({ level: "aviso", field: "features", message: `Ritual acima do círculo acessível: ${over.map((r) => r.name).join(", ")}.` });
  }
  // ---- variantes de suplemento (somente por escolha da mesa) ----
  if (doc.houseVariants["determinacao"]) {
    const m = doc.manual["pd"];
    const f = field("pd", "Pontos de Determinação (variante)", [], { overrides: ov, pending: m ? undefined : "Variante ativada pela mesa: informe os PD e a origem do valor (regra não implementada)." });
    if (m) { f.manual = m; f.value = m.value; f.display = m.value; }
    else c.pending.push({ key: "manual.pd", label: "Determinação", message: "Preencha os Pontos de Determinação manualmente (variante de suplemento).", step: "atributos" });
    c.fields["pd"] = f;
  }
  // PV, PE e Sanidade são acompanhados diretamente no modo de sessão (sem recursos extras aqui)
  // ---- habilidades e poderes ----
  if (origin && b.originId !== "outra") {
    const m = doc.manual["originPower"];
    c.features.push({ id: "auto.origin", name: `Poder de origem (${origin.name})`, text: m ? `${m.value}\nOrigem do texto: ${m.origin}` : "Preencha o efeito conforme o livro da mesa (campo sem texto integrado).", category: "poder", origin: m ? "manual" : "regra", homebrew: false, approvedAsHouseRule: false, locked: true, auto: true });
    if (!m) c.pending.push({ key: "manual.originPower", label: "Poder de origem", message: "Informe o poder de origem e a página do livro.", step: "origem" });
  }
  if (cls && b.trilha) c.features.push({ id: "auto.trilha", name: `Trilha: ${b.trilha}`, text: "Habilidades de trilha em NEX 10%, 40%, 65% e 99% — registre-as abaixo com a fonte.", category: "poder", origin: "regra", homebrew: false, approvedAsHouseRule: false, locked: true, auto: true });
  c.features.push(...doc.features);

  c.info.push(
    { label: "Classe", value: cls?.name ?? "—" },
    { label: "Origem", value: origin?.name ?? "—" },
    { label: "NEX", value: `${b.nex}%` },
    { label: "Trilha", value: b.trilha || "—" },
    { label: "Patente", value: b.patente || "—" },
  );
  return c;
}
