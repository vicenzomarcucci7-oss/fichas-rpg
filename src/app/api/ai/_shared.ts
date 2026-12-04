import { z } from "zod";
import { HttpError } from "@/lib/http";
import { getOwnedSheet, parseSheet } from "@/lib/sheets";
import { SheetDocSchema } from "@/rules/doc";

/** Carrega a ficha do dono e usa o documento atual enviado pelo editor (validado), preservando o que já foi preenchido. */
export async function loadForAi(userId: string, body: unknown) {
  const b = z.object({ sheetId: z.string(), doc: z.unknown().optional() }).passthrough().parse(body);
  const s = await getOwnedSheet(userId, b.sheetId);
  const saved = parseSheet(s);
  const doc = b.doc ? SheetDocSchema.parse(b.doc) : saved.doc;
  if (doc.kind !== s.kind) throw new HttpError(400, "Tipo de ficha divergente.");
  return { doc, sources: saved.sources };
}
