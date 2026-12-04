/** Ponto único de cálculo: construtor, editor, sessão e PDF usam esta função. */
import type { SheetDoc } from "./doc";
import type { Computed } from "./computed";
import { computeDndPc } from "./dnd/pc";
import { computeDndMonster } from "./dnd/monster";
import { computeOpAgent } from "./op/agent";
import { computeOpThreat } from "./op/threat";
import { COVERAGE } from "./dnd/data";
import { OP_COVERAGE } from "./op/data";

export function computeSheet(doc: SheetDoc): Computed {
  let c: Computed;
  switch (doc.kind) {
    case "dnd_pc": c = computeDndPc(doc); break;
    case "dnd_monster": c = computeDndMonster(doc); break;
    case "op_agent": c = computeOpAgent(doc); break;
    case "op_threat": c = computeOpThreat(doc); break;
  }
  // regras da casa e homebrew
  for (const f of doc.features) {
    if (f.homebrew && doc.aiRulesMode === "livros" && !f.approvedAsHouseRule)
      c.issues.push({ level: "aviso", field: "features", message: `"${f.name}" é homebrew e a mesa está em "Somente regras dos livros": aprove como regra da casa ou remova.` });
  }
  for (const [k, ov] of Object.entries(doc.overrides)) {
    if (!ov.reason?.trim()) c.issues.push({ level: "aviso", field: k, message: `Ajuste manual em ${k} sem motivo.` });
  }
  return c;
}

export function rulesCoverage(system: "dnd" | "op") {
  return system === "dnd" ? COVERAGE : OP_COVERAGE;
}

/** Valores principais para modo de sessão */
export function sessionMaxima(doc: SheetDoc, c: Computed) {
  const n = (k: string) => (typeof c.fields[k]?.value === "number" ? (c.fields[k].value as number) : null);
  if (doc.system === "dnd") return { hp: n("hp"), pe: null, san: null };
  return { hp: n("pv"), pe: n("pe"), san: n("san") };
}

export * from "./doc";
export type { Computed, CalcField } from "./computed";
