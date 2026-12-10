import { z } from "zod";
import { api, HttpError, json } from "@/lib/http";
import { AI_MODELS, effectiveAi, keyHint, localSettingsAllowed, readAiSettings, writeAiSettings } from "@/lib/settings";

/** Estado da configuração de IA. A chave nunca é devolvida, só os 4 últimos caracteres. */
export const GET = api(async () => {
  const eff = effectiveAi();
  return json({
    allowed: localSettingsAllowed(),
    hasKey: !!eff.apiKey,
    keyHint: keyHint(eff.apiKey),
    keySource: eff.keySource,
    model: eff.model,
    models: AI_MODELS,
    provider: (process.env.AI_PROVIDER || "").toLowerCase() || null,
  });
});

const Body = z.object({
  apiKey: z.string().trim().max(400).optional(),
  model: z.enum(AI_MODELS.map((m) => m.id) as [string, ...string[]]).optional(),
  removeKey: z.boolean().optional(),
});

export const PUT = api(async (req) => {
  if (!localSettingsAllowed()) throw new HttpError(403, "Neste servidor a IA é configurada pelo administrador, no arquivo .env.");
  const b = Body.parse(await req.json());
  if (b.apiKey && !/^sk-ant-[A-Za-z0-9_-]{20,}$/.test(b.apiKey)) throw new HttpError(400, "Isso não parece uma chave da Anthropic. Ela começa com sk-ant- e é bem longa.");
  const cur = readAiSettings();
  writeAiSettings({ apiKey: b.removeKey ? undefined : b.apiKey || cur.apiKey, model: b.model || cur.model });
  const eff = effectiveAi();
  return json({ ok: true, hasKey: !!eff.apiKey, keyHint: keyHint(eff.apiKey), keySource: eff.keySource, model: eff.model });
});
