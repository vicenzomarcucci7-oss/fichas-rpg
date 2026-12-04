import { prisma } from "@/lib/db";
import { api, json, notFound } from "@/lib/http";

export const POST = api<{ params: Promise<{ id: string }> }>(async (_req, user, { params }) => {
  const { id } = await params;
  const r = await prisma.book.updateMany({ where: { id, userId: user.id }, data: { status: "pendente", progress: 0 } });
  if (!r.count) notFound("Livro");
  await prisma.job.create({ data: { type: "index_book", payload: { bookId: id } } });
  return json({ ok: true });
});
