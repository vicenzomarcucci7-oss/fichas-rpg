import { prisma } from "@/lib/db";
import { getUser } from "@/lib/auth";
import { readStored, fileExists } from "@/lib/storage";

export const runtime = "nodejs";

/** Entrega o PDF somente ao dono (inclusive em acesso por URL direta). */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getUser();
  if (!user) return new Response("Não autenticado", { status: 401 });
  const { id } = await params;
  const book = await prisma.book.findFirst({ where: { id, userId: user.id } });
  if (!book) return new Response("Livro não encontrado", { status: 404 });
  if (!(await fileExists(book.filePath))) return new Response("Arquivo do livro ausente no armazenamento. Reenvie o PDF na biblioteca.", { status: 410 });
  const buf = await readStored(book.filePath);
  return new Response(new Uint8Array(buf), {
    headers: { "content-type": "application/pdf", "content-disposition": `inline; filename="livro-${book.id}.pdf"`, "cache-control": "private, no-store", "x-content-type-options": "nosniff" },
  });
}
