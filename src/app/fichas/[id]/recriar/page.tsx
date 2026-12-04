import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePageUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { parseSheet } from "@/lib/sheets";
import { RecreateForm } from "@/components/RecreateForm";

export const metadata = { title: "Recriar em outro sistema – Fichas RPG" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requirePageUser(`/fichas/${id}/recriar`);
  const s = await prisma.sheet.findFirst({ where: { id, userId: user.id } });
  if (!s) notFound();
  const p = parseSheet(s);
  return (
    <div className="space-y-4 px-4 py-6">
      <p className="mx-auto max-w-3xl text-sm"><Link className="underline" href={`/fichas/${id}`}>← Voltar à ficha</Link></p>
      <h1 className="h1 mx-auto max-w-3xl">Recriar em outro sistema</h1>
      <RecreateForm id={s.id} doc={p.doc} />
    </div>
  );
}
