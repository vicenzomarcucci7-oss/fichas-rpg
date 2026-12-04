/** Ameaça de Ordem Paranormal: criatura paranormal ou adversário humano. */
import type { DocOf } from "../doc";
import { type Computed, emptyComputed, field, textField } from "../computed";
import { ELEMENTS, OP_ATTRS } from "./data";
import { diceExpr } from "./agent";

/**
 * ESTIMATIVAS PRÓPRIAS por VD (não são tabelas oficiais). Premissas:
 * VD comparável ao NEX somado do grupo; PV ~ 2,5×VD + 20; Defesa cresce 1 a cada 10 de VD.
 */
export function estimateByVD(vd: number) {
  return {
    defesa: 12 + Math.floor(vd / 10),
    pv: Math.round(2.5 * vd + 20),
    attackBonus: 5 + Math.floor(vd / 20) * 5,
    attackDice: Math.min(5, 1 + Math.floor(vd / 40)),
    damage: `${Math.max(1, Math.floor(vd / 20))}d8+${Math.floor(vd / 10)}`,
    dt: 10 + Math.floor(vd / 5),
    presenceDt: 10 + Math.floor(vd / 5),
    presenceDamage: `${Math.max(1, Math.floor(vd / 20))}d6`,
    nexImmune: Math.min(99, Math.max(5, Math.round(vd / 2 / 5) * 5)),
  };
}

export function computeOpThreat(doc: DocOf<"op_threat">): Computed {
  const c = emptyComputed("op_threat");
  const b = doc.build;
  const ov = doc.overrides;
  const est = estimateByVD(b.vd);
  const creature = b.threatType === "criatura";
  c.title = doc.name || "Ameaça sem nome";
  c.subtitle = [creature ? `Criatura de ${b.element ? ELEMENTS[b.element] : "elemento não definido"}` : "Adversário humano", b.size, `VD ${b.vd}`].join(" · ");
  c.assumptions.push(
    `Defesa, PV, ataques, dano e DTs sugeridos são ESTIMATIVAS PRÓPRIAS para VD ${b.vd} (não reproduzem tabelas oficiais). Premissa: VD comparável ao NEX somado do grupo. Ajuste com motivo.`,
  );
  for (const a of OP_ATTRS) c.abilities.push({ key: a.key, label: a.label, score: b.attributes[a.key], mod: b.attributes[a.key], display: String(b.attributes[a.key]) });
  c.fields["vd"] = field("vd", "Valor de Desafio", [{ label: "VD informado", value: b.vd }], { overrides: ov });
  c.fields["defesa"] = field("defesa", "Defesa", [{ label: `Estimativa VD ${b.vd}`, value: est.defesa, source: "Estimativa própria" }], { overrides: ov });
  c.fields["pv"] = field("pv", "Pontos de Vida", [{ label: `Estimativa VD ${b.vd}`, value: est.pv, source: "Estimativa própria" }], { overrides: ov });
  c.fields["attack"] = textField("attack", "Teste de ataque sugerido", diceExpr(Math.max(b.attributes.for, b.attributes.agi, est.attackDice), est.attackBonus), [{ label: "Dados = maior entre FOR/AGI e a estimativa", value: est.attackDice }, { label: "Bônus estimado", value: est.attackBonus, source: "Estimativa própria" }], ov);
  c.fields["damage"] = textField("damage", "Dano sugerido por ataque", est.damage, [{ label: `Estimativa VD ${b.vd}`, value: est.damage, source: "Estimativa própria" }], ov);
  c.fields["dt"] = field("dt", "DT de habilidades", [{ label: `Estimativa VD ${b.vd}`, value: est.dt, source: "Estimativa própria" }], { overrides: ov });
  c.fields["deslocamento"] = textField("deslocamento", "Deslocamento", b.speed, [], ov);
  c.info.push({ label: "Tipo", value: creature ? "Criatura paranormal" : "Adversário humano" });
  if (creature) {
    if (!b.element) c.pending.push({ key: "element", label: "Elemento", message: "Escolha o elemento da criatura.", step: "base" });
    c.info.push({ label: "Elemento", value: b.element ? ELEMENTS[b.element] : "—" });
    if (b.presence.enabled) {
      const dt = b.presence.dt ?? est.presenceDt;
      const dmg = b.presence.damage ?? est.presenceDamage;
      const nex = b.presence.nexImmune ?? est.nexImmune;
      c.fields["presence"] = textField("presence", "Presença Perturbadora", `DT ${dt} Vontade, ${dmg} de dano mental; NEX ${nex}% ou mais imune`, [
        { label: "DT", value: dt, source: b.presence.dt ? "Informado" : "Estimativa própria" },
        { label: "Dano mental", value: dmg, source: b.presence.damage ? "Informado" : "Estimativa própria" },
        { label: "NEX imune", value: nex, source: b.presence.nexImmune ? "Informado" : "Estimativa própria" },
      ], ov);
    }
    if (b.enigma) c.info.push({ label: "Enigma de Medo", value: b.enigma });
  }
  c.info.push({ label: "Sentidos", value: b.senses || "—" }, { label: "Resistências", value: b.resistances || "—" }, { label: "Vulnerabilidades", value: b.vulnerabilities || "—" });
  if (b.skillsText) c.info.push({ label: "Perícias", value: b.skillsText });
  if (!doc.features.some((f) => ["acao", "habilidade", "reacao"].includes(f.category)))
    c.pending.push({ key: "features", label: "Ações", message: "Adicione pelo menos uma ação ou habilidade.", step: "acoes" });
  c.features.push(...doc.features);
  return c;
}
