import { z } from "zod";
import { prisma } from "@/lib/db";
import { api, json, HttpError } from "@/lib/http";
import { isPdf, saveFile, sha256, userPath, fileExists } from "@/lib/storage";
import { RULE_VERSIONS } from "@/rules/doc";

export const runtime = "nodejs";

export const GET = api(async (req, user) => {
  const url = new URL(req.url);
  const system = url.searchParams.get("system") ?? undefined;
  const books = await prisma.book.findMany({ where: { userId: user.id, ...(system ? { system } : {}) }, orderBy: [{ system: "asc" }, { createdAt: "asc" }], omit: { filePath: true } });
  return json({ books });
});

const Meta = z.object({
  title: z.string().trim().min(1, "Informe o título").max(200),
  system: z.enum(["dnd", "op"]),
  version: z.string().refine((v) => v in RULE_VERSIONS, "Versão inválida"),
  edition: z.string().max(100).default(""),
  language: z.string().max(20).default("pt-BR"),
  category: z.enum(["basico", "suplemento", "casa"]),
  authorized: z.literal("sim", { message: "Confirme que você tem autorização para usar este livro." }),
});

export const POST = api(async (req, user) => {
  const fd = await req.formData();
  const file = fd.get("file");
  if (!(file instanceof File)) throw new HttpError(400, "Envie um arquivo PDF.");
  const meta = Meta.parse(Object.fromEntries([...fd.entries()].filter(([k]) => k !== "file")));
  if (RULE_VERSIONS[meta.version as keyof typeof RULE_VERSIONS].system !== meta.system) throw new HttpError(400, "A versão não pertence ao sistema escolhido.");
  const buf = Buffer.from(await file.arrayBuffer());
  if (!isPdf(buf)) throw new HttpError(400, "O arquivo não é um PDF válido.");
  const hash = sha256(buf);
  // arquivo idêntico já enviado por este usuário: reaproveita (sem novo upload/OCR/indexação)
  const same = await prisma.book.findUnique({ where: { userId_fileHash: { userId: user.id, fileHash: hash } } });
  if (same) return json({ book: same, reused: true, message: "Este arquivo já está na sua biblioteca; nada foi reprocessado." });
  const rel = userPath(user.id, "books", hash);
  if (!(await fileExists(rel))) await saveFile(rel, buf);
  const book = await prisma.book.create({ data: { userId: user.id, title: meta.title, system: meta.system, version: meta.version, edition: meta.edition, language: meta.language, category: meta.category, fileHash: hash, filePath: rel, fileSize: buf.length } });
  await prisma.job.create({ data: { type: "index_book", payload: { bookId: book.id } } });
  return json({ book, reused: false }, 201);
});
