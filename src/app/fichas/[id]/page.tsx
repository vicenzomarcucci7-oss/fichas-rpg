import { Suspense } from "react";
import { notFound } from "next/navigation";
import { requirePageUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { parseSheet } from "@/lib/sheets";
import { SheetEditor } from "@/components/editor/SheetEditor";

export const metadata = { title: "Editar ficha – Fichas RPG" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requirePageUser(`/fichas/${id}`);
  const s = await prisma.sheet.findFirst({ where: { id, userId: user.id } });
  if (!s) notFound();
  const p = parseSheet(s);
  return (
    <Suspense>
      <SheetEditor init={{ id: s.id, status: s.status, doc: p.doc, sources: p.sources, originSheetId: s.originSheetId, updatedAt: s.updatedAt.toISOString() }} />
    </Suspense>
  );
}
