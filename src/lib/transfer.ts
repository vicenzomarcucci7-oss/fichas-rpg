/**
 * Transferência de dados entre instalações (ex.: do Docker para o aplicativo Windows).
 * Exporta para uma pasta com:
 *   fichas-rpg-dados.json   resumo (formato, versão, migrações do banco, contagens)
 *   tabelas/<Tabela>.ndjson uma linha JSON por registro
 *   arquivos/users/...      PDFs enviados (livros e modelos)
 * Não exporta sessões de login, fila de processamento nem a chave de IA (.config).
 */
import { createHash } from "node:crypto";
import { createReadStream, createWriteStream } from "node:fs";
import fs from "node:fs/promises";
import path from "node:path";
import readline from "node:readline";
import { Prisma, type PrismaClient } from "@prisma/client";
import { STORAGE_DIR } from "./storage";

export const TRANSFER_FORMAT = "fichas-rpg-dados";
export const MANIFEST = "fichas-rpg-dados.json";
/** Ordem respeita as dependências entre tabelas. */
export const TABLES = ["User", "Book", "BookPage", "BookChunk", "SheetTemplate", "TablePreset", "Sheet", "AiUsage"] as const;
type Table = (typeof TABLES)[number];

export type Manifest = { format: typeof TRANSFER_FORMAT; formatVersion: 1; exportedAt: string; migrations: string[]; counts: Record<string, number>; files: number };

const FILE_RE = /^users\/[a-z0-9]+\/(books|templates)\/([a-f0-9]{64})\.pdf$/i;
const delegate = (db: PrismaClient | Prisma.TransactionClient, t: Table) =>
  (db as unknown as Record<string, { findMany: (a: unknown) => Promise<Record<string, unknown>[]>; createMany: (a: unknown) => Promise<unknown> }>)[t[0].toLowerCase() + t.slice(1)];

function fieldsOf(t: Table) {
  const m = Prisma.dmmf.datamodel.models.find((x) => x.name === t);
  if (!m) throw new Error(`Tabela desconhecida: ${t}`);
  return m.fields.filter((f) => f.kind === "scalar");
}

async function appliedMigrations(db: PrismaClient): Promise<string[]> {
  const rows = await db.$queryRaw<{ migration_name: string }[]>`SELECT migration_name FROM "_prisma_migrations" WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL ORDER BY migration_name`;
  return rows.map((r) => r.migration_name);
}

async function* walk(dir: string, base = dir): AsyncGenerator<string> {
  let entries;
  try { entries = await fs.readdir(dir, { withFileTypes: true }); } catch { return; }
  for (const e of entries) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) yield* walk(p, base);
    else if (e.isFile()) yield path.relative(base, p).split(path.sep).join("/");
  }
}

export async function exportAll(db: PrismaClient, outDir: string, log: (m: string) => void = () => {}): Promise<Manifest> {
  await fs.mkdir(path.join(outDir, "tabelas"), { recursive: true });
  const counts: Record<string, number> = {};
  for (const t of TABLES) {
    const out = createWriteStream(path.join(outDir, "tabelas", `${t}.ndjson`), { encoding: "utf8" });
    let n = 0;
    let cursor: string | undefined;
    for (;;) {
      const rows = await delegate(db, t).findMany({ take: 500, orderBy: { id: "asc" }, ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}) });
      for (const r of rows) if (!out.write(JSON.stringify(r) + "\n")) await new Promise((ok) => out.once("drain", ok));
      n += rows.length;
      if (rows.length < 500) break;
      cursor = rows[rows.length - 1].id as string;
    }
    await new Promise<void>((ok, bad) => out.end((e?: Error | null) => (e ? bad(e) : ok())));
    counts[t] = n;
    log(`${t}: ${n} registro(s)`);
  }
  let files = 0;
  for await (const rel of walk(path.join(STORAGE_DIR, "users"))) {
    const full = `users/${rel}`;
    if (!FILE_RE.test(full)) continue;
    const dest = path.join(outDir, "arquivos", ...full.split("/"));
    await fs.mkdir(path.dirname(dest), { recursive: true });
    await fs.copyFile(path.join(STORAGE_DIR, ...full.split("/")), dest);
    files++;
  }
  log(`Arquivos PDF: ${files}`);
  const manifest: Manifest = { format: TRANSFER_FORMAT, formatVersion: 1, exportedAt: new Date().toISOString(), migrations: await appliedMigrations(db), counts, files };
  await fs.writeFile(path.join(outDir, MANIFEST), JSON.stringify(manifest, null, 2));
  return manifest;
}

function revive(t: Table, raw: Record<string, unknown>) {
  const row: Record<string, unknown> = {};
  for (const f of fieldsOf(t)) {
    const v = raw[f.name];
    if (v === undefined) continue;
    if (f.type === "DateTime") row[f.name] = v === null ? null : new Date(v as string);
    else if (f.type === "Json") row[f.name] = v === null ? Prisma.DbNull : v;
    else row[f.name] = v;
  }
  return row;
}

async function sha256File(p: string) {
  const h = createHash("sha256");
  for await (const c of createReadStream(p)) h.update(c as Buffer);
  return h.digest("hex");
}

export class TransferError extends Error {}

/**
 * Importa uma pasta exportada. Só é permitido numa instalação ainda sem fichas, livros, modelos e mesas:
 * assim nenhuma informação local é perdida. As contas locais (sem dados) são substituídas pelas importadas.
 */
export async function importAll(db: PrismaClient, dir: string, log: (m: string) => void = () => {}) {
  let manifest: Manifest;
  try { manifest = JSON.parse(await fs.readFile(path.join(dir, MANIFEST), "utf8")); } catch { throw new TransferError("A pasta escolhida não tem os dados exportados do Fichas RPG (arquivo fichas-rpg-dados.json não encontrado)."); }
  if (manifest.format !== TRANSFER_FORMAT || manifest.formatVersion !== 1) throw new TransferError("Formato de exportação desconhecido.");
  const local = await appliedMigrations(db);
  const unknown = (manifest.migrations ?? []).filter((m) => !local.includes(m));
  if (unknown.length) throw new TransferError("Os dados vieram de uma versão mais nova do Fichas RPG. Atualize o aplicativo antes de importar.");

  const busy = await Promise.all([db.sheet.count(), db.book.count(), db.sheetTemplate.count(), db.tablePreset.count()]);
  if (busy.some((n) => n > 0)) throw new TransferError("Este aplicativo já tem fichas, livros ou modelos. Para não misturar nem apagar nada, a importação só é feita numa instalação ainda vazia.");

  // 1) arquivos PDF: conferidos pelo nome (hash SHA-256) antes de copiar
  const warnings: string[] = [];
  const copied: string[] = [];
  let files = 0;
  for await (const rel of walk(path.join(dir, "arquivos", "users"))) {
    const full = `users/${rel}`;
    const m = FILE_RE.exec(full);
    if (!m) { warnings.push(`Arquivo ignorado: ${full}`); continue; }
    const src = path.join(dir, "arquivos", ...full.split("/"));
    if ((await sha256File(src)) !== m[2].toLowerCase()) { warnings.push(`Arquivo corrompido ignorado: ${full}`); continue; }
    const dest = path.join(STORAGE_DIR, ...full.split("/"));
    await fs.mkdir(path.dirname(dest), { recursive: true });
    try { await fs.copyFile(src, dest, fs.constants.COPYFILE_EXCL); copied.push(dest); } catch (e) { if ((e as NodeJS.ErrnoException).code !== "EEXIST") throw e; }
    files++;
  }
  log(`Arquivos PDF conferidos: ${files}`);

  // 2) banco: tudo numa única transação (se algo falhar, nada fica pela metade)
  const counts: Record<string, number> = {};
  try {
    await db.$transaction(async (tx) => {
      await tx.user.deleteMany({});
      for (const t of TABLES) {
        let batch: Record<string, unknown>[] = [];
        let n = 0;
        const flush = async () => { if (batch.length) { await delegate(tx, t).createMany({ data: batch }); n += batch.length; batch = []; } };
        const file = path.join(dir, "tabelas", `${t}.ndjson`);
        try { await fs.access(file); } catch { counts[t] = 0; continue; }
        const rl = readline.createInterface({ input: createReadStream(file, { encoding: "utf8" }), crlfDelay: Infinity });
        for await (const line of rl) {
          if (!line.trim()) continue;
          batch.push(revive(t, JSON.parse(line)));
          if (batch.length >= 500) await flush();
        }
        await flush();
        counts[t] = n;
        log(`${t}: ${n} registro(s)`);
      }
      // livros que estavam na fila ou em processamento voltam para a fila do aplicativo
      const pending = await tx.book.findMany({ where: { status: { in: ["pendente", "processando"] } }, select: { id: true } });
      for (const b of pending) {
        await tx.book.update({ where: { id: b.id }, data: { status: "pendente", progress: 0 } });
        await tx.job.create({ data: { type: "index_book", payload: { bookId: b.id } } });
      }
    }, { timeout: 30 * 60_000, maxWait: 60_000 });
  } catch (e) {
    for (const p of copied) await fs.unlink(p).catch(() => {});
    throw e;
  }

  const missing = [
    ...(await db.book.findMany({ select: { title: true, filePath: true } })).map((b) => ({ name: b.title, p: b.filePath })),
    ...(await db.sheetTemplate.findMany({ select: { name: true, filePath: true } })).map((t) => ({ name: t.name, p: t.filePath })),
  ];
  for (const x of missing) {
    try { await fs.access(path.join(STORAGE_DIR, ...x.p.split(/[\\/]/))); } catch { warnings.push(`PDF não encontrado na exportação: "${x.name}".`); }
  }
  return { counts, files, warnings };
}
