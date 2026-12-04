import { z } from "zod";
import { api, json, HttpError } from "@/lib/http";
import { aiReview } from "@/lib/ai/service";
import { loadForAi } from "../_shared";

export const maxDuration = 300;

/** Revisa apenas uma habilidade: envia só ela e os trechos relacionados. */
export const POST = api(async (req, user) => {
  const body = await req.json();
  const { featureId } = z.object({ featureId: z.string() }).parse(body);
  const { doc, sources } = await loadForAi(user.id, body);
  const f = doc.features.find((x) => x.id === featureId);
  if (!f) throw new HttpError(404, "Habilidade não encontrada");
  return json({ proposal: await aiReview(user.id, doc, sources, f) });
});
