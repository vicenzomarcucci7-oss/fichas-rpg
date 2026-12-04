import { prisma } from "@/lib/db";
import { getUser } from "@/lib/auth";
import { readStored, fileExists } from "@/lib/storage";

export const runtime = "nodejs";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getUser();
  if (!user) return new Response("Não autenticado", { status: 401 });
  const { id } = await params;
  const t = await prisma.sheetTemplate.findFirst({ where: { id, userId: user.id } });
  if (!t) return new Response("Modelo não encontrado", { status: 404 });
  if (!(await fileExists(t.filePath))) return new Response("Arquivo do modelo ausente", { status: 410 });
  return new Response(new Uint8Array(await readStored(t.filePath)), { headers: { "content-type": "application/pdf", "cache-control": "private, no-store" } });
}
