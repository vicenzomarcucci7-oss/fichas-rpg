import { z } from "zod";
import { api, json } from "@/lib/http";
import { parseRequest } from "@/lib/parse-request";

/** Interpretação do pedido direto: feita por código (sem chamada de IA). */
export const POST = api(async (req) => {
  const { text } = z.object({ text: z.string().min(1).max(4000) }).parse(await req.json());
  return json({ parsed: parseRequest(text) });
});
