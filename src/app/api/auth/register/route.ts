import { z } from "zod";
import { prisma } from "@/lib/db";
import { createSession, hashPassword } from "@/lib/auth";
import { json } from "@/lib/http";

const Body = z.object({ name: z.string().trim().min(1, "Informe seu nome").max(80), email: z.string().trim().toLowerCase().email("E-mail inválido"), password: z.string().min(8, "A senha precisa ter pelo menos 8 caracteres").max(200) });

export async function POST(req: Request) {
  const p = Body.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return json({ error: p.error.issues[0].message }, 400);
  const exists = await prisma.user.findUnique({ where: { email: p.data.email } });
  if (exists) return json({ error: "Já existe uma conta com este e-mail." }, 409);
  const user = await prisma.user.create({ data: { name: p.data.name, email: p.data.email, passwordHash: await hashPassword(p.data.password) } });
  await createSession(user.id);
  return json({ ok: true });
}
