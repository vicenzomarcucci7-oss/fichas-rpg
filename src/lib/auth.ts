/** Autenticação por sessão em cookie httpOnly; validação sempre no servidor. */
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { prisma } from "./db";

export const COOKIE = "fichas_sid";
const DAYS = 30;

function hashToken(t: string) {
  return createHash("sha256").update(t + (process.env.SESSION_SECRET ?? "")).digest("hex");
}

export async function hashPassword(pw: string) {
  return bcrypt.hash(pw, 10);
}
export async function verifyPassword(pw: string, hash: string) {
  return bcrypt.compare(pw, hash);
}

export async function createSession(userId: string) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + DAYS * 86400_000);
  await prisma.session.create({ data: { id: hashToken(token), userId, expiresAt } });
  const jar = await cookies();
  jar.set(COOKIE, token, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", expires: expiresAt });
}

export async function destroySession() {
  const jar = await cookies();
  const t = jar.get(COOKIE)?.value;
  if (t) await prisma.session.deleteMany({ where: { id: hashToken(t) } });
  jar.delete(COOKIE);
}

export type SessionUser = { id: string; email: string; name: string };

export async function getUser(): Promise<SessionUser | null> {
  const jar = await cookies();
  const t = jar.get(COOKIE)?.value;
  if (!t) return null;
  const s = await prisma.session.findUnique({ where: { id: hashToken(t) }, include: { user: true } });
  if (!s || s.expiresAt < new Date()) return null;
  return { id: s.user.id, email: s.user.email, name: s.user.name };
}

/** Para páginas: redireciona para login. */
export async function requirePageUser(next?: string): Promise<SessionUser> {
  const u = await getUser();
  if (!u) redirect(`/entrar${next ? `?next=${encodeURIComponent(next)}` : ""}`);
  return u;
}
