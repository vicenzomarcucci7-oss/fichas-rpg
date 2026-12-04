/** Estruturas de saída dos cálculos, compartilhadas por prévia, sessão e PDF. */
import type { Feature, Override } from "./doc";

export type CalcPart = { label: string; value: number | string; source?: string };

export type CalcField = {
  key: string;
  label: string;
  /** valor final exibido (ajuste manual tem prioridade sobre o cálculo) */
  value: number | string;
  display: string;
  computed: number | string | null;
  parts: CalcPart[];
  formula?: string;
  override?: Override;
  /** quando o cálculo depende de regra não implementada ou decisão pendente */
  pending?: string;
  manual?: { value: string; origin: string };
  unit?: string;
};

export type Pending = { key: string; label: string; message: string; step?: string };
export type Issue = { level: "erro" | "aviso"; message: string; field?: string };

export type SkillLine = { key: string; label: string; attr: string; bonus: number; display: string; grade: string };
export type AttackLine = { name: string; hit: string; damage: string; notes: string; source?: string };
export type ResourceLine = { id: string; label: string; max: number; recovery: string; source?: string };

export type Computed = {
  kind: string;
  title: string;
  subtitle: string;
  fields: Record<string, CalcField>;
  abilities: { key: string; label: string; score: number; mod: number; display: string }[];
  saves: SkillLine[];
  skills: SkillLine[];
  attacks: AttackLine[];
  resources: ResourceLine[];
  spellcasting?: {
    ability: string;
    dc: CalcField;
    attack: CalcField;
    slots: { level: number; total: number }[];
    pactSlots?: { level: number; total: number };
    cantrips?: CalcField;
    prepared?: CalcField;
  };
  features: (Feature & { auto?: boolean })[];
  pending: Pending[];
  issues: Issue[];
  /** linhas extras para bloco de estatísticas (monstros/ameaças) e cabeçalho */
  info: { label: string; value: string }[];
  /** observações sobre estimativas e premissas */
  assumptions: string[];
};

export function fmtMod(n: number): string {
  return n >= 0 ? `+${n}` : `${n}`;
}

export function field(
  key: string,
  label: string,
  parts: CalcPart[],
  opts: { overrides?: Record<string, Override>; formula?: string; unit?: string; pending?: string; asMod?: boolean; base?: number } = {},
): CalcField {
  const computed = opts.pending ? null : parts.reduce((s, p) => s + (typeof p.value === "number" ? p.value : 0), opts.base ?? 0);
  const ov = opts.overrides?.[key];
  const value = ov ? ov.value : computed ?? "—";
  const display =
    typeof value === "number" ? (opts.asMod ? fmtMod(value) : String(value)) + (opts.unit ? ` ${opts.unit}` : "") : String(value);
  return { key, label, value, display, computed, parts, formula: opts.formula, override: ov, pending: opts.pending, unit: opts.unit };
}

export function textField(key: string, label: string, value: string, parts: CalcPart[] = [], overrides?: Record<string, Override>, pending?: string): CalcField {
  const ov = overrides?.[key];
  const v = ov ? ov.value : value;
  return { key, label, value: v, display: String(v), computed: value, parts, override: ov, pending };
}

export function emptyComputed(kind: string): Computed {
  return {
    kind,
    title: "",
    subtitle: "",
    fields: {},
    abilities: [],
    saves: [],
    skills: [],
    attacks: [],
    resources: [],
    features: [],
    pending: [],
    issues: [],
    info: [],
    assumptions: [],
  };
}
