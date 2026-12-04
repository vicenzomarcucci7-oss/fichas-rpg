import { prisma } from "@/lib/db";
import { api, json } from "@/lib/http";
import { getOwnedSheet } from "@/lib/sheets";

export const POST = api<{ params: Promise<{ id: string }> }>(async (_req, user, { params }) => {
  const { id } = await params;
  const s = await getOwnedSheet(user.id, id);
  const doc = { ...(s.doc as Record<string, unknown>), name: `${s.name} (cópia)` };
  const copy = await prisma.sheet.create({ data: { userId: user.id, name: `${s.name} (cópia)`, system: s.system, version: s.version, kind: s.kind, status: s.status, doc, sources: s.sources ?? {}, sessionState: {} } });
  return json({ id: copy.id }, 201);
});
