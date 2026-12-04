import { prisma } from "@/lib/db";
import { api, json, notFound, HttpError } from "@/lib/http";
import { isPdf, saveFile, sha256, userPath, fileExists } from "@/lib/storage";

export const runtime = "nodejs";

/** Substitui o arquivo de um livro: nova revisão e reindexação (fichas antigas mantêm a revisão usada). */
export const POST = api<{ params: Promise<{ id: string }> }>(async (req, user, { params }) => {
  const { id } = await params;
  const book = await prisma.book.findFirst({ where: { id, userId: user.id } });
  if (!book) notFound("Livro");
  const file = (await req.formData()).get("file");
  if (!(file instanceof File)) throw new HttpError(400, "Envie um arquivo PDF.");
  const buf = Buffer.from(await file.arrayBuffer());
  if (!isPdf(buf)) throw new HttpError(400, "O arquivo não é um PDF válido.");
  const hash = sha256(buf);
  if (hash === book.fileHash) return json({ ok: true, message: "Arquivo idêntico ao atual; nada foi reprocessado." });
  const dup = await prisma.book.findFirst({ where: { userId: user.id, fileHash: hash } });
  if (dup) throw new HttpError(409, `Este arquivo já está cadastrado como "${dup.title}".`);
  const rel = userPath(user.id, "books", hash);
  if (!(await fileExists(rel))) await saveFile(rel, buf);
  await prisma.book.update({ where: { id }, data: { fileHash: hash, filePath: rel, fileSize: buf.length, revision: { increment: 1 }, status: "pendente", progress: 0, failedPages: [], error: null } });
  await prisma.job.create({ data: { type: "index_book", payload: { bookId: id } } });
  return json({ ok: true });
});
