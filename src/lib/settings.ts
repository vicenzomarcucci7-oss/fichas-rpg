/**
 * Configurações feitas pela tela "Configurações" (somente servidor).
 * Ficam num arquivo dentro da pasta privada de dados (STORAGE_DIR/.config/ia.json), nunca no navegador
 * e nunca no repositório. A chave nunca volta para a tela: só se mostra que existe e os 4 últimos caracteres.
 * A tela só pode alterar algo quando LOCAL_SETTINGS=1 (aplicativo instalado e Docker no próprio computador).
 * Num site público, a chave continua vindo só do .env do servidor.
 * No aplicativo Windows, SETTINGS_ENCRYPTION_KEY (protegida pelo cofre do sistema) faz o arquivo ser gravado
 * criptografado (AES-256-GCM). Sem essa variável (site e Docker), o arquivo continua como antes.
 */
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { STORAGE_DIR } from "./storage";

export const AI_MODELS = [
  { id: "claude-opus-5-5", label: "Claude Opus 5.5 – melhor qualidade (mais caro)" },
  { id: "claude-sonnet-5-5", label: "Claude Sonnet 5.5 – equilíbrio entre qualidade e custo" },
  { id: "claude-haiku-5-5", label: "Claude Haiku 5.5 – mais rápido e mais barato" },
] as const;

export type AiSettings = { apiKey?: string; model?: string };

const FILE = () => path.join(STORAGE_DIR, ".config", "ia.json");

export const localSettingsAllowed = () => process.env.LOCAL_SETTINGS === "1";

type Sealed = { v: 1; enc: "aes-256-gcm"; iv: string; tag: string; data: string };

function encryptionKey(): Buffer | null {
  const hex = process.env.SETTINGS_ENCRYPTION_KEY || "";
  return /^[0-9a-f]{64}$/i.test(hex) ? Buffer.from(hex, "hex") : null;
}

function seal(plain: string, key: Buffer): Sealed {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key, iv);
  const data = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return { v: 1, enc: "aes-256-gcm", iv: iv.toString("base64"), tag: c.getAuthTag().toString("base64"), data: data.toString("base64") };
}

function unseal(s: Sealed, key: Buffer): string {
  const d = createDecipheriv("aes-256-gcm", key, Buffer.from(s.iv, "base64"));
  d.setAuthTag(Buffer.from(s.tag, "base64"));
  return Buffer.concat([d.update(Buffer.from(s.data, "base64")), d.final()]).toString("utf8");
}

export function readAiSettings(): AiSettings {
  try {
    let s = JSON.parse(fs.readFileSync(FILE(), "utf8")) as AiSettings & Partial<Sealed>;
    if (s.enc) {
      // Arquivo criptografado: sem a chave certa, é como se não houvesse configuração (nada quebra).
      const key = encryptionKey();
      if (s.enc !== "aes-256-gcm" || !key) return {};
      s = JSON.parse(unseal(s as Sealed, key)) as AiSettings;
    }
    return { apiKey: typeof s.apiKey === "string" ? s.apiKey : undefined, model: typeof s.model === "string" ? s.model : undefined };
  } catch {
    return {};
  }
}

export function writeAiSettings(next: AiSettings) {
  const file = FILE();
  fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  const tmp = file + ".tmp";
  const key = encryptionKey();
  const body = key ? seal(JSON.stringify(next), key) : next;
  fs.writeFileSync(tmp, JSON.stringify(body), { mode: 0o600 });
  fs.renameSync(tmp, file);
}

/** Chave e modelo em uso: a tela de Configurações tem prioridade sobre o .env. */
export function effectiveAi() {
  const s = readAiSettings();
  const apiKey = s.apiKey || process.env.ANTHROPIC_API_KEY || "";
  const model = s.model || process.env.AI_MODEL || "claude-opus-5-5";
  return { apiKey, model, keySource: s.apiKey ? ("app" as const) : process.env.ANTHROPIC_API_KEY ? ("env" as const) : null };
}

export const keyHint = (k: string) => (k ? `…${k.slice(-4)}` : "");
