import { describe, expect, it } from "vitest";
import { parseRequest } from "@/lib/parse-request";

describe("pedido direto", () => {
  it("aproveita sistema, tipo, referência e NEX", () => {
    const r = parseRequest("Crie o Zoro como agente de Ordem Paranormal com 35% de NEX");
    expect(r).toMatchObject({ system: "op", kind: "op_agent", reference: "Zoro", nex: 35, missing: [] });
  });
  it("pede sistema e intenção quando faltam", () => {
    const r = parseRequest("Crie o Zoro");
    expect(r.reference).toBe("Zoro");
    expect(r.missing).toEqual(["system", "intent"]);
    expect(r.questions.length).toBe(2);
  });
  it("D&D nível 8", () => {
    const r = parseRequest("Gere o Zoro em D&D no nível 8");
    expect(r).toMatchObject({ system: "dnd", kind: "dnd_pc", level: 8, reference: "Zoro" });
  });
  it("monstro para grupo", () => {
    const r = parseRequest("Crie um monstro de D&D para quatro personagens de nível 5");
    expect(r).toMatchObject({ system: "dnd", kind: "dnd_monster", party: { size: 4, level: 5 }, level: null });
  });
  it("criatura de sangue VD 40", () => {
    const r = parseRequest("Uma criatura de Sangue de VD 40 em Ordem Paranormal");
    expect(r).toMatchObject({ system: "op", kind: "op_threat", vd: 40, element: "sangue", threatType: "criatura" });
  });
});
