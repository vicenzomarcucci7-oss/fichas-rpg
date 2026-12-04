import { z } from "zod";
import { api, json } from "@/lib/http";
import { aiGenerate } from "@/lib/ai/service";
import { parseRequest } from "@/lib/parse-request";
import { loadForAi } from "../_shared";

export const maxDuration = 300;

export const POST = api(async (req, user) => {
  const body = await req.json();
  const { idea } = z.object({ idea: z.string().trim().min(3, "Descreva a ideia").max(4000) }).parse(body);
  const { doc, sources } = await loadForAi(user.id, body);
  const proposal = await aiGenerate(user.id, doc, sources, idea, parseRequest(idea));
  return json({ proposal });
});
