/** Armazenamento privado de arquivos (fora de /public). Acesso somente via rotas autenticadas. */
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile, stat, unlink } from "node:fs/promises";
import path from "node:path";

export const STORAGE_DIR = path.resolve(process.env.STORAGE_DIR || "./storage");

export function sha256(buf: Buffer | Uint8Array): string {
  return createHash("sha256").update(buf).digest("hex");
}

/** Caminho relativo seguro dentro da pasta do usuário. */
export function userPath(userId: string, kind: "books" | "templates", hash: string): string {
  if (!/^[a-z0-9]+$/i.test(userId) || !/^[a-f0-9]{64}$/.test(hash)) throw new Error("Caminho inválido");
  return path.join("users", userId, kind, `${hash}.pdf`);
}

export function absPath(rel: string): string {
  const p = path.resolve(STORAGE_DIR, rel);
  if (!p.startsWith(STORAGE_DIR + path.sep)) throw new Error("Acesso negado ao caminho");
  return p;
}

export async function saveFile(rel: string, data: Buffer): Promise<void> {
  const p = absPath(rel);
  await mkdir(path.dirname(p), { recursive: true });
  await writeFile(p, data);
}

export async function readStored(rel: string): Promise<Buffer> {
  return readFile(absPath(rel));
}

export async function fileExists(rel: string): Promise<boolean> {
  try {
    await stat(absPath(rel));
    return true;
  } catch {
    return false;
  }
}

export async function removeFile(rel: string) {
  try { await unlink(absPath(rel)); } catch { /* já removido */ }
}

export function isPdf(buf: Buffer): boolean {
  return buf.subarray(0, 5).toString("latin1") === "%PDF-";
}
