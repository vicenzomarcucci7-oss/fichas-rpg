/**
 * Dados de DEMONSTRAÇÃO: cria um usuário de teste. Não cria livros (use os PDFs DEMO de demo-assets/ pela interface).
 * Uso: npm run db:seed
 */
import { prisma } from "../src/lib/db";
import bcrypt from "bcryptjs";
const hashPassword = (pw: string) => bcrypt.hash(pw, 10);

async function main() {
  const email = "demo@fichas.local";
  const exists = await prisma.user.findUnique({ where: { email } });
  if (exists) { console.log(`Usuário de demonstração já existe: ${email}`); return; }
  await prisma.user.create({ data: { email, name: "Mesa de demonstração", passwordHash: await hashPassword("demo-fichas-123") } });
  console.log(`Usuário de DEMONSTRAÇÃO criado: ${email} / senha demo-fichas-123`);
}
main().finally(() => prisma.$disconnect());
