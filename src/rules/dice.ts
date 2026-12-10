/**
 * Rolagem de dados. O sorteio usa o gerador criptográfico do navegador/Node (crypto.getRandomValues),
 * sem viés de módulo. Toda rolagem acontece só quando o usuário clica; o resultado aplicado fica
 * guardado na ficha e nunca é sorteado de novo pelo sistema.
 */

export type Rng = (sides: number) => number;

/** Um número inteiro de 1 a `sides`, uniforme. */
export const cryptoRng: Rng = (sides) => {
  const limit = Math.floor(0x100000000 / sides) * sides;
  const buf = new Uint32Array(1);
  for (;;) {
    globalThis.crypto.getRandomValues(buf);
    if (buf[0] < limit) return (buf[0] % sides) + 1;
  }
};

export const DICE = [4, 6, 8, 10, 12, 20, 100] as const;

export type Roll = {
  /** como o usuário leria: "2d6+3", "4d6 (descarta o menor)" */
  label: string;
  dice: { sides: number; value: number; dropped?: boolean }[];
  modifier: number;
  total: number;
  /** observação curta: "vantagem", "crítico", "falha crítica" */
  note?: string;
};

export function rollDice(count: number, sides: number, modifier = 0, rng: Rng = cryptoRng): Roll {
  const n = Math.max(1, Math.min(100, Math.floor(count)));
  const dice = Array.from({ length: n }, () => ({ sides, value: rng(sides) }));
  const total = dice.reduce((s, d) => s + d.value, 0) + modifier;
  const note = n === 1 && sides === 20 ? (dice[0].value === 20 ? "20 natural" : dice[0].value === 1 ? "1 natural" : undefined) : undefined;
  return { label: `${n}d${sides}${fmtMod(modifier)}`, dice, modifier, total, note };
}

/** Expressões como "d20", "2d6+3", "1d8 + 1d6 - 1". */
export function parseExpression(expr: string): { count: number; sides: number }[] & { modifier?: number } | null {
  const s = expr.toLowerCase().replace(/\s+/g, "");
  if (!s || !/^[+-]?(\d*d\d+|\d+)([+-](\d*d\d+|\d+))*$/.test(s)) return null;
  const parts = s.match(/[+-]?[^+-]+/g) ?? [];
  const out = [] as { count: number; sides: number }[] & { modifier?: number };
  let modifier = 0;
  for (const p of parts) {
    const sign = p.startsWith("-") ? -1 : 1;
    const body = p.replace(/^[+-]/, "");
    if (body.includes("d")) {
      const [c, f] = body.split("d");
      const count = c ? Number(c) : 1, sides = Number(f);
      if (sign < 0 || count < 1 || count > 100 || sides < 2 || sides > 1000) return null;
      out.push({ count, sides });
    } else modifier += sign * Number(body);
  }
  if (out.length === 0) return null;
  out.modifier = modifier;
  return out;
}

export function rollExpression(expr: string, rng: Rng = cryptoRng): Roll | null {
  const p = parseExpression(expr);
  if (!p) return null;
  const dice = p.flatMap((g) => Array.from({ length: g.count }, () => ({ sides: g.sides, value: rng(g.sides) })));
  const modifier = p.modifier ?? 0;
  return { label: expr.replace(/\s+/g, ""), dice, modifier, total: dice.reduce((s, d) => s + d.value, 0) + modifier };
}

/** D&D: d20 com vantagem ou desvantagem (rola dois e fica com o maior ou o menor). */
export function rollD20(mode: "normal" | "vantagem" | "desvantagem", modifier = 0, rng: Rng = cryptoRng): Roll {
  if (mode === "normal") return rollDice(1, 20, modifier, rng);
  const a = rng(20), b = rng(20);
  const keep = mode === "vantagem" ? Math.max(a, b) : Math.min(a, b);
  const keptFirst = a === keep;
  const dice = [{ sides: 20, value: a, dropped: !keptFirst }, { sides: 20, value: b, dropped: keptFirst }];
  return { label: `d20 com ${mode}${fmtMod(modifier)}`, dice, modifier, total: keep + modifier, note: keep === 20 ? "20 natural" : keep === 1 ? "1 natural" : undefined };
}

/** D&D: um valor de atributo, 4d6 descartando o menor. */
export function roll4d6DropLowest(rng: Rng = cryptoRng): Roll {
  const values = [rng(6), rng(6), rng(6), rng(6)];
  const low = values.indexOf(Math.min(...values));
  const dice = values.map((value, i) => ({ sides: 6, value, dropped: i === low }));
  return { label: "4d6 (descarta o menor)", dice, modifier: 0, total: values.reduce((s, v) => s + v, 0) - values[low] };
}

/**
 * Ordem Paranormal: teste de atributo. Rola tantos d20 quanto o valor do atributo e fica com o maior;
 * com atributo 0, rola 2d20 e fica com o menor. O bônus da perícia soma no final.
 */
export function rollOpTest(attribute: number, bonus = 0, rng: Rng = cryptoRng): Roll {
  const zero = attribute <= 0;
  const n = zero ? 2 : Math.min(attribute, 20);
  const values = Array.from({ length: n }, () => rng(20));
  const keep = zero ? Math.min(...values) : Math.max(...values);
  const keepIdx = values.indexOf(keep);
  const dice = values.map((value, i) => ({ sides: 20, value, dropped: i !== keepIdx }));
  return { label: zero ? `2d20, fica o menor (atributo 0)${fmtMod(bonus)}` : `${n}d20, fica o maior${fmtMod(bonus)}`, dice, modifier: bonus, total: keep + bonus, note: keep === 20 ? "20 natural" : undefined };
}

function fmtMod(m: number) { return m ? (m > 0 ? `+${m}` : `${m}`) : ""; }
