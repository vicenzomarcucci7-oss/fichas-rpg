import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { getUser, type SessionUser } from "./auth";

export class HttpError extends Error {
  constructor(public status: number, message: string, public details?: unknown) {
    super(message);
  }
}

export function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status });
}

/** Envolve um handler de API: exige usuário autenticado e converte erros em respostas JSON. */
export function api<C>(handler: (req: Request, user: SessionUser, ctx: C) => Promise<Response>) {
  return async (req: Request, ctx: C) => {
    try {
      const user = await getUser();
      if (!user) return json({ error: "Não autenticado" }, 401);
      return await handler(req, user, ctx);
    } catch (e) {
      if (e instanceof HttpError) return json({ error: e.message, details: e.details }, e.status);
      if (e instanceof ZodError) return json({ error: "Dados inválidos", details: e.issues.map((i) => ({ path: i.path.join("."), message: i.message })) }, 400);
      console.error(e);
      return json({ error: "Erro interno" }, 500);
    }
  };
}

export function notFound(what = "Recurso"): never {
  // 404 também para itens de outros usuários: não revela existência
  throw new HttpError(404, `${what} não encontrado`);
}
