import { describe, it, expect, beforeEach, afterAll, vi } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "fichas-settings-"));
process.env.STORAGE_DIR = dir;
const file = path.join(dir, ".config", "ia.json");
const KEY = "a".repeat(64);

async function load() {
  vi.resetModules();
  return import("../src/lib/settings");
}

describe("configurações de IA", () => {
  beforeEach(() => { fs.rmSync(path.join(dir, ".config"), { recursive: true, force: true }); delete process.env.SETTINGS_ENCRYPTION_KEY; });
  afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));

  it("sem chave de proteção grava como antes (site e Docker)", async () => {
    const s = await load();
    s.writeAiSettings({ apiKey: "sk-teste-1234", model: "m" });
    expect(JSON.parse(fs.readFileSync(file, "utf8"))).toEqual({ apiKey: "sk-teste-1234", model: "m" });
    expect(s.readAiSettings()).toEqual({ apiKey: "sk-teste-1234", model: "m" });
  });

  it("com chave de proteção (aplicativo) grava criptografado e lê de volta", async () => {
    process.env.SETTINGS_ENCRYPTION_KEY = KEY;
    const s = await load();
    s.writeAiSettings({ apiKey: "sk-teste-1234", model: "m" });
    const raw = fs.readFileSync(file, "utf8");
    expect(raw).not.toContain("sk-teste");
    expect(JSON.parse(raw).enc).toBe("aes-256-gcm");
    expect(s.readAiSettings()).toEqual({ apiKey: "sk-teste-1234", model: "m" });
  });

  it("arquivo antigo sem criptografia continua sendo lido pelo aplicativo", async () => {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify({ apiKey: "sk-antiga-9999" }));
    process.env.SETTINGS_ENCRYPTION_KEY = KEY;
    const s = await load();
    expect(s.readAiSettings().apiKey).toBe("sk-antiga-9999");
  });

  it("chave de proteção errada ou ausente não quebra: fica sem configuração", async () => {
    process.env.SETTINGS_ENCRYPTION_KEY = KEY;
    (await load()).writeAiSettings({ apiKey: "sk-teste-1234" });
    process.env.SETTINGS_ENCRYPTION_KEY = "b".repeat(64);
    expect((await load()).readAiSettings()).toEqual({});
    delete process.env.SETTINGS_ENCRYPTION_KEY;
    expect((await load()).readAiSettings()).toEqual({});
  });
});
