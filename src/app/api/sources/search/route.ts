import { prisma } from "@/lib/db";
import { api, json } from "@/lib/http";
import { detectConflict, searchSources } from "@/lib/search";

/** Busca nos livros selecionados. Filtra sempre por usuário, sistema, versão e seleção. */
export const GET = api(async (req, user) => {
  const u = new URL(req.url);
  const q = u.searchParams.get("q") ?? "";
  const system = u.searchParams.get("system") ?? "dnd";
  const version = u.searchParams.get("version") ?? undefined;
  const bookIds = (u.searchParams.get("books") ?? "").split(",").filter(Boolean);
  const hits = await searchSources({ userId: user.id, system, version, bookIds, query: q, limit: 10 });
  const missing = bookIds.length ? await prisma.book.findMany({ where: { userId: user.id, id: { in: bookIds }, status: { notIn: ["pronto", "parcial"] } }, select: { id: true, title: true, status: true } }) : [];
  const gone = bookIds.length - (await prisma.book.count({ where: { userId: user.id, id: { in: bookIds } } }));
  return json({ hits: hits.map(({ content: _c, ...h }) => h), conflict: detectConflict(hits), notReady: missing, missingBooks: gone });
});
