import { prisma } from "@/lib/db";
import { api, json, notFound } from "@/lib/http";
import { PresetBody, checkOwnership } from "../route";

type Ctx = { params: Promise<{ id: string }> };

export const PUT = api<Ctx>(async (req, user, { params }) => {
  const { id } = await params;
  const cur = await prisma.tablePreset.findFirst({ where: { id, userId: user.id } });
  if (!cur) notFound("Conjunto");
  const body = PresetBody.parse(await req.json());
  await checkOwnership(user.id, body);
  if (body.isDefault) await prisma.tablePreset.updateMany({ where: { userId: user.id, system: body.system, id: { not: id } }, data: { isDefault: false } });
  const preset = await prisma.tablePreset.update({ where: { id }, data: body });
  return json({ preset });
});

export const DELETE = api<Ctx>(async (_req, user, { params }) => {
  const { id } = await params;
  const r = await prisma.tablePreset.deleteMany({ where: { id, userId: user.id } });
  if (!r.count) notFound("Conjunto");
  return json({ ok: true });
});
