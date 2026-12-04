import { z } from "zod";
import { prisma } from "@/lib/db";
import { api, json, notFound } from "@/lib/http";
import { removeFile } from "@/lib/storage";

type Ctx = { params: Promise<{ id: string }> };

export const GET = api<Ctx>(async (req, user, { params }) => {
  const { id } = await params;
  const book = await prisma.book.findFirst({ where: { id, userId: user.id }, omit: { filePath: true } });
  if (!book) notFound("Livro");
  const url = new URL(req.url);
  const page = Number(url.searchParams.get("pagina") ?? 0);
  const pages = await prisma.bookPage.findMany({ where: { bookId: id }, select: { pageIndex: true, printedLabel: true, method: true, reason: true, chars: true }, orderBy: { pageIndex: "asc" } });
  const current = page ? await prisma.bookPage.findUnique({ where: { bookId_pageIndex: { bookId: id, pageIndex: page } } }) : null;
  return json({ book, pages, current });
});

const Patch = z.object({ title: z.string().min(1).max(200).optional(), edition: z.string().max(100).optional(), language: z.string().max(20).optional(), category: z.enum(["basico", "suplemento", "casa"]).optional() });

export const PATCH = api<Ctx>(async (req, user, { params }) => {
  const { id } = await params;
  const data = Patch.parse(await req.json());
  const r = await prisma.book.updateMany({ where: { id, userId: user.id }, data });
  if (!r.count) notFound("Livro");
  return json({ ok: true });
});

export const DELETE = api<Ctx>(async (_req, user, { params }) => {
  const { id } = await params;
  const book = await prisma.book.findFirst({ where: { id, userId: user.id } });
  if (!book) notFound("Livro");
  await prisma.book.delete({ where: { id } });
  const others = await prisma.book.count({ where: { filePath: book.filePath } });
  if (!others) await removeFile(book.filePath);
  // remove o livro dos conjuntos de mesa
  const presets = await prisma.tablePreset.findMany({ where: { userId: user.id } });
  for (const p of presets) {
    const ids = (p.bookIds as string[]).filter((b) => b !== id);
    if (ids.length !== (p.bookIds as string[]).length) await prisma.tablePreset.update({ where: { id: p.id }, data: { bookIds: ids } });
  }
  return json({ ok: true });
});
