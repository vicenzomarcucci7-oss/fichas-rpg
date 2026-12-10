import { describe, expect, it } from "vitest";
import { cryptoRng, parseExpression, roll4d6DropLowest, rollD20, rollDice, rollExpression, rollOpTest, type Rng } from "@/rules/dice";

/** Gerador previsível: devolve os valores na ordem dada. */
const seq = (...v: number[]): Rng => { let i = 0; return () => v[i++ % v.length]; };

describe("dados", () => {
  it("gerador fica sempre dentro do dado e cobre todas as faces", () => {
    const seen = new Set<number>();
    for (let i = 0; i < 4000; i++) { const v = cryptoRng(6); expect(v).toBeGreaterThanOrEqual(1); expect(v).toBeLessThanOrEqual(6); seen.add(v); }
    expect(seen.size).toBe(6);
  });
  it("soma dados e modificador", () => {
    const r = rollDice(2, 6, 3, seq(4, 5));
    expect(r.total).toBe(12);
    expect(r.label).toBe("2d6+3");
  });
  it("lê expressões e recusa as inválidas", () => {
    expect(rollExpression("1d8 + 1d6 - 1", seq(8, 6))!.total).toBe(13);
    expect(rollExpression("d20+5", seq(10))!.total).toBe(15);
    expect(parseExpression("2d")).toBeNull();
    expect(parseExpression("abc")).toBeNull();
    expect(parseExpression("-1d6")).toBeNull();
  });
  it("vantagem fica com o maior; desvantagem com o menor", () => {
    expect(rollD20("vantagem", 2, seq(7, 15)).total).toBe(17);
    expect(rollD20("desvantagem", 2, seq(7, 15)).total).toBe(9);
  });
  it("4d6 descarta só um dado, o menor", () => {
    const r = roll4d6DropLowest(seq(1, 1, 5, 6));
    expect(r.total).toBe(12);
    expect(r.dice.filter((d) => d.dropped).length).toBe(1);
  });
  it("Ordem Paranormal: fica com o maior; atributo 0 rola 2 e fica com o menor", () => {
    expect(rollOpTest(3, 5, seq(4, 17, 9)).total).toBe(22);
    const z = rollOpTest(0, 0, seq(12, 3));
    expect(z.dice.length).toBe(2);
    expect(z.total).toBe(3);
  });
});
