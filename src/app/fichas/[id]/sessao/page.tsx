import { notFound } from "next/navigation";
import { requirePageUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { parseSheet } from "@/lib/sheets";
import { SessionView } from "@/components/SessionView";

export const metadata = { title: "Modo de sessão – Fichas RPG" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requirePageUser(`/fichas/${id}/sessao`);
  const s = await prisma.sheet.findFirst({ where: { id, userId: user.id } });
  if (!s) notFound();
  const p = parseSheet(s);
  return <SessionView id={s.id} doc={p.doc} initial={p.session} />;
}
