/** Busca de trechos nos livros do usuário, sempre filtrada por usuário, sistema, versão e livros selecionados. */
import { Prisma } from "@prisma/client";
import { prisma } from "./db";

export type SourceHit = {
  chunkId: string;
  bookId: string;
  bookTitle: string;
  category: string;
  pageIndex: number;
  printedLabel: string | null;
  snippet: string;
  content: string;
  rank: number;
};

export async function searchSources(opts: { userId: string; system: string; version?: string; bookIds: string[]; query: string; limit?: number }): Promise<SourceHit[]> {
  const q = opts.query.trim();
  if (!q || opts.bookIds.length === 0) return [];
  const limit = Math.min(opts.limit ?? 8, 30);
  const rows = await prisma.$queryRaw<SourceHit[]>`
    SELECT c.id AS "chunkId", b.id AS "bookId", b.title AS "bookTitle", b.category, c."pageIndex", c."printedLabel",
           ts_headline('portuguese', c.content, websearch_to_tsquery('portuguese', ${q}), 'MaxWords=40, MinWords=15, StartSel=«, StopSel=»') AS snippet,
           c.content,
           ts_rank(c.tsv, websearch_to_tsquery('portuguese', ${q}))::float AS rank
    FROM "BookChunk" c
    JOIN "Book" b ON b.id = c."bookId"
    WHERE b."userId" = ${opts.userId}
      AND b.system = ${opts.system}
      ${opts.version ? Prisma.sql`AND (b.version = ${opts.version})` : Prisma.empty}
      AND b.id IN (${Prisma.join(opts.bookIds)})
      AND c.tsv @@ websearch_to_tsquery('portuguese', ${q})
    ORDER BY rank DESC
    LIMIT ${limit}`;
  if (rows.length) return rows;
  // tentativa mais ampla: qualquer termo (OR)
  const terms = q.split(/\s+/).filter((t) => t.length > 2).map((t) => t.replace(/[^\p{L}\p{N}]/gu, "")).filter(Boolean);
  if (terms.length < 2) return [];
  const orQuery = terms.join(" or ");
  return prisma.$queryRaw<SourceHit[]>`
    SELECT c.id AS "chunkId", b.id AS "bookId", b.title AS "bookTitle", b.category, c."pageIndex", c."printedLabel",
           ts_headline('portuguese', c.content, websearch_to_tsquery('portuguese', ${orQuery}), 'MaxWords=40, MinWords=15, StartSel=«, StopSel=»') AS snippet,
           c.content,
           ts_rank(c.tsv, websearch_to_tsquery('portuguese', ${orQuery}))::float AS rank
    FROM "BookChunk" c JOIN "Book" b ON b.id = c."bookId"
    WHERE b."userId" = ${opts.userId} AND b.system = ${opts.system}
      ${opts.version ? Prisma.sql`AND (b.version = ${opts.version})` : Prisma.empty}
      AND b.id IN (${Prisma.join(opts.bookIds)})
      AND c.tsv @@ websearch_to_tsquery('portuguese', ${orQuery})
    ORDER BY rank DESC LIMIT ${limit}`;
}

/** Detecta possível conflito: o mesmo tema aparece em livros diferentes habilitados. */
export function detectConflict(hits: SourceHit[]): { books: { id: string; title: string }[] } | null {
  const books = new Map<string, string>();
  for (const h of hits.slice(0, 6)) books.set(h.bookId, h.bookTitle);
  return books.size > 1 ? { books: [...books].map(([id, title]) => ({ id, title })) } : null;
}
