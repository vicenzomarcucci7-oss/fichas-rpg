import Anthropic from "@anthropic-ai/sdk";
import { api, json } from "@/lib/http";
import { effectiveAi } from "@/lib/settings";

/**
 * Testa a chave e o modelo sem gastar créditos: só consulta as informações do modelo escolhido.
 */
export const POST = api(async () => {
  const { apiKey, model } = effectiveAi();
  if (!apiKey) return json({ ok: false, message: "Nenhuma chave cadastrada." });
  try {
    const info = await new Anthropic({ apiKey, maxRetries: 1, timeout: 20_000 }).models.retrieve(model);
    return json({ ok: true, message: `Chave válida. Modelo disponível: ${info.display_name ?? model}.` });
  } catch (e) {
    const status = (e as { status?: number }).status;
    const message =
      status === 401 ? "A chave foi recusada. Confira se copiou a chave inteira, ou crie uma nova no Console da Anthropic." :
      status === 403 ? "A chave não tem permissão para este modelo. Escolha outro modelo ou confira sua conta." :
      status === 404 ? "Este modelo não está disponível para a sua chave. Escolha outro modelo." :
      status === 429 ? "Limite de uso atingido na sua conta. Tente de novo em alguns minutos." :
      status === undefined ? "Não foi possível falar com a Anthropic. Confira sua internet." :
      `A Anthropic respondeu com erro ${status}.`;
    return json({ ok: false, message });
  }
});
