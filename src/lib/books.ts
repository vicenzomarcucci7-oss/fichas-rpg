/**
 * Processamento de livros em segundo plano (executado pelo worker).
 * Extrai texto página a página, usa OCR apenas onde não há texto, identifica numeração impressa
 * somente quando ela existe no PDF, divide em trechos e indexa para busca.
 */
import { execFile, spawnSync } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { prisma } from "./db";
import { absPath } from "./storage";

const exec = promisify(execFile);
const MIN_CHARS = 25;

export function ocrAvailable(): boolean {
  const t = spawnSync(process.env.TESSERACT_BIN || "tesseract", ["--version"]);
  const p = spawnSync(process.env.PDFTOPPM_BIN || "pdftoppm", ["-v"]);
  return t.status === 0 && (p.status === 0 || p.status === 99);
}

async function ocrPage(file: string, pageIndex: number): Promise<string> {
  const dir = await mkdtemp(path.join(tmpdir(), "ocr-"));
  try {
    const prefix = path.join(dir, "p");
    await exec(process.env.PDFTOPPM_BIN || "pdftoppm", ["-f", String(pageIndex), "-l", String(pageIndex), "-r", "200", "-png", "-singlefile", file, prefix], { timeout: 120_000 });
    const { stdout } = await exec(process.env.TESSERACT_BIN || "tesseract", [`${prefix}.png`, "stdout", "-l", process.env.OCR_LANG || "por+eng"], { timeout: 180_000, maxBuffer: 20 * 1024 * 1024 });
    return stdout;
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

export function chunkText(text: string, target = 900): string[] {
  const clean = text.replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
  if (!clean) return [];
  const paras = clean.split(/\n\s*\n|(?<=[.!?])\s+(?=[A-ZÀ-Ú])/);
  const out: string[] = [];
  let cur = "";
  for (const p of paras) {
    if ((cur + " " + p).length > target && cur) {
      out.push(cur.trim());
      cur = p;
    } else cur = cur ? `${cur} ${p}` : p;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

type PdfJs = typeof import("pdfjs-dist/legacy/build/pdf.mjs");
let pdfjsP: Promise<PdfJs> | null = null;
async function pdfjs(): Promise<PdfJs> {
  if (!pdfjsP) {
    pdfjsP = import("pdfjs-dist/legacy/build/pdf.mjs").then((m) => {
      const req = createRequire(import.meta.url);
      // URL file:// (no Windows um caminho "C:\..." não é aceito pelo import do pdf.js)
      m.GlobalWorkerOptions.workerSrc = pathToFileURL(req.resolve("pdfjs-dist/legacy/build/pdf.worker.mjs")).href;
      return m;
    });
  }
  return pdfjsP;
}

/** Extrai o texto e a numeração impressa (quando identificável) de cada página. */
export async function extractPages(buf: Uint8Array, onPage?: (i: number, total: number) => Promise<void> | void) {
  const lib = await pdfjs();
  const doc = await lib.getDocument({ data: buf, useSystemFonts: true, disableFontFace: true, isEvalSupported: false }).promise;
  let labels: string[] | null = null;
  try { labels = await doc.getPageLabels(); } catch { labels = null; }
  const pages: { pageIndex: number; text: string; printedLabel: string | null }[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const vp = page.getViewport({ scale: 1 });
    const tc = await page.getTextContent();
    let lastY: number | null = null;
    let text = "";
    const margins: string[] = [];
    for (const it of tc.items as { str: string; transform: number[]; hasEOL?: boolean }[]) {
      if (!("str" in it)) continue;
      const y = it.transform[5];
      if (lastY !== null && Math.abs(y - lastY) > 2) text += "\n";
      text += it.str + (it.hasEOL ? "\n" : "");
      lastY = y;
      // número isolado no topo ou rodapé da página = numeração impressa
      if (/^\s*\d{1,4}\s*$/.test(it.str) && (y < vp.height * 0.08 || y > vp.height * 0.92)) margins.push(it.str.trim());
    }
    let printed: string | null = null;
    // rótulo de página só conta quando difere do índice simples (rótulos "1,2,3" padrão não informam nada)
    if (labels && labels[i - 1] && labels.some((l, idx) => l !== String(idx + 1))) printed = labels[i - 1];
    else if (margins.length) printed = margins[margins.length - 1];
    pages.push({ pageIndex: i, text: text.trim(), printedLabel: printed });
    page.cleanup();
    await onPage?.(i, doc.numPages);
  }
  await doc.destroy();
  return pages;
}

export async function processBook(bookId: string, log: (m: string) => void = console.log) {
  const book = await prisma.book.findUnique({ where: { id: bookId } });
  if (!book) throw new Error("Livro não encontrado");
  await prisma.book.update({ where: { id: bookId }, data: { status: "processando", progress: 0, error: null } });

  // arquivo idêntico já indexado (mesmo hash): reaproveita o índice, sem refazer OCR
  const twin = await prisma.book.findFirst({ where: { fileHash: book.fileHash, status: { in: ["pronto", "parcial"] }, id: { not: book.id } } });
  if (twin) {
    log(`Reaproveitando índice do arquivo idêntico ${twin.id}`);
    await prisma.$transaction([
      prisma.bookChunk.deleteMany({ where: { bookId } }),
      prisma.bookPage.deleteMany({ where: { bookId } }),
    ]);
    const pages = await prisma.bookPage.findMany({ where: { bookId: twin.id } });
    await prisma.bookPage.createMany({ data: pages.map(({ id: _id, bookId: _b, ...p }) => ({ ...p, bookId })) });
    const chunks = await prisma.bookChunk.findMany({ where: { bookId: twin.id }, select: { pageIndex: true, printedLabel: true, ordinal: true, content: true } });
    await prisma.bookChunk.createMany({ data: chunks.map((c) => ({ ...c, bookId })) });
    await prisma.book.update({ where: { id: bookId }, data: { status: twin.status, progress: 100, pageCount: twin.pageCount, ocrPages: twin.ocrPages, failedPages: twin.failedPages ?? [] } });
    return;
  }

  const file = absPath(book.filePath);
  const buf = new Uint8Array(await readFile(file));
  const ocr = ocrAvailable();
  const pages = await extractPages(buf, async (i, total) => {
    if (i % 5 === 0 || i === total) await prisma.book.update({ where: { id: bookId }, data: { progress: Math.round((i / total) * 60), pageCount: total } });
  });
  await prisma.$transaction([prisma.bookChunk.deleteMany({ where: { bookId } }), prisma.bookPage.deleteMany({ where: { bookId } })]);
  const failed: { page: number; reason: string }[] = [];
  let ocrCount = 0;
  let ordinal = 0;
  for (const p of pages) {
    let text = p.text;
    let method = "texto";
    let reason: string | null = null;
    if (text.replace(/\s/g, "").length < MIN_CHARS) {
      if (ocr) {
        try {
          const t = await ocrPage(file, p.pageIndex);
          if (t.replace(/\s/g, "").length >= MIN_CHARS) {
            text = t;
            method = "ocr";
            ocrCount++;
          } else {
            method = "falha";
            reason = "Página ilegível: sem texto extraível e OCR não reconheceu conteúdo";
          }
        } catch (e) {
          method = "falha";
          reason = `Falha no OCR: ${(e as Error).message.slice(0, 160)}`;
        }
      } else {
        method = "falha";
        reason = "Página sem texto extraível e OCR indisponível no servidor";
      }
    }
    if (method === "falha") failed.push({ page: p.pageIndex, reason: reason! });
    await prisma.bookPage.create({ data: { bookId, pageIndex: p.pageIndex, printedLabel: p.printedLabel, method, reason, chars: text.length, text: method === "falha" ? "" : text } });
    if (method !== "falha") {
      const chunks = chunkText(text);
      if (chunks.length)
        await prisma.bookChunk.createMany({ data: chunks.map((content) => ({ bookId, pageIndex: p.pageIndex, printedLabel: p.printedLabel, ordinal: ordinal++, content })) });
    }
    await prisma.book.update({ where: { id: bookId }, data: { progress: 60 + Math.round((p.pageIndex / pages.length) * 40) } });
  }
  const status = failed.length === 0 ? "pronto" : failed.length === pages.length ? "erro" : "parcial";
  await prisma.book.update({
    where: { id: bookId },
    data: { status, progress: 100, pageCount: pages.length, ocrPages: ocrCount, failedPages: failed, error: status === "erro" ? "Nenhuma página pôde ser lida" : null },
  });
  log(`Livro ${book.title}: ${pages.length} páginas, ${ocrCount} com OCR, ${failed.length} com falha`);
}
