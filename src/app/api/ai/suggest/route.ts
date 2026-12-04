import { z } from "zod";
import { api, json } from "@/lib/http";
import { aiSuggest } from "@/lib/ai/service";
import { loadForAi } from "../_shared";

export const maxDuration = 300;

export const POST = api(async (req, user) => {
  const body = await req.json();
  const { focus } = z.object({ focus: z.string().max(1000).default("") }).parse(body);
  const { doc, sources } = await loadForAi(user.id, body);
  return json({ proposal: await aiSuggest(user.id, doc, sources, focus) });
});
