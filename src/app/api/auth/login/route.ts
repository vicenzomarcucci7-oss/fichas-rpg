import { z } from "zod";
import { prisma } from "@/lib/db";
import { createSession, verifyPassword } from "@/lib/auth";
import { json } from "@/lib/http";

const Body = z.object({ email: z.string().trim().toLowerCase(), password: z.string() });

export async function POST(req: Request) {
  const p = Body.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return json({ error: "Informe e-mail e senha." }, 400);
  const user = await prisma.user.findUnique({ where: { email: p.data.email } });
  if (!user || !(await verifyPassword(p.data.password, user.passwordHash))) return json({ error: "E-mail ou senha incorretos." }, 401);
  await createSession(user.id);
  return json({ ok: true });
}
