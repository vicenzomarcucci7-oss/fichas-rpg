import { prisma } from "@/lib/db";
import { api, json, HttpError } from "@/lib/http";
import { ExportFileSchema } from "@/rules/doc";
import { resolveTemplate } from "@/lib/sheets";
import { computeSheet } from "@/rules";

/** Importa JSON exportado. Valida antes de gravar; livros/modelos ausentes viram avisos. */
export const POST = api(async (req, user) => {
  let raw: unknown;
  try { raw = await req.json(); } catch { throw new HttpError(400, "Arquivo não é um JSON válido."); }
  const parsed = ExportFileSchema.safeParse(raw);
  if (!parsed.success) throw new HttpError(400, "Arquivo de ficha inválido.", parsed.error.issues.slice(0, 10).map((i) => ({ path: i.path.join("."), message: i.message })));
  const s = parsed.data.sheet;
  if (s.doc.kind !== s.kind || s.doc.version !== s.version || s.doc.system !== s.system) throw new HttpError(400, "Sistema, versão e tipo do arquivo não conferem com o documento.");
  const warnings: string[] = [];
  const owned = await prisma.book.findMany({ where: { userId: user.id, id: { in: s.sources.books.map((b) => b.id) } } });
  const books = s.sources.books.filter((b) => owned.some((o) => o.id === b.id));
  for (const b of s.sources.books) if (!owned.some((o) => o.id === b.id)) warnings.push(`Livro ausente na sua biblioteca: "${b.title}" (rev. ${b.revision}). Trechos e citações dele ficam indisponíveis até você cadastrá-lo.`);
  for (const b of owned) { const ref = s.sources.books.find((x) => x.id === b.id); if (ref && ref.revision !== b.revision) warnings.push(`"${b.title}" está na revisão ${b.revision}; a ficha usou a revisão ${ref.revision}.`); }
  let template = s.sources.template;
  if (template && !template.id.startsWith("builtin:")) {
    const t = await resolveTemplate(user.id, s.kind, template.id);
    if (t.id !== template.id) { warnings.push(`Modelo de ficha "${template.name}" não encontrado; será usado o layout próprio.`); template = { id: t.id, name: t.name, revision: t.revision }; }
  }
  const c = computeSheet(s.doc);
  const snap = s.computedSnapshot ?? {};
  const diffs = Object.entries(snap).filter(([k, v]) => c.fields[k] && String(c.fields[k].value) !== String(v)).map(([k, v]) => `${c.fields[k].label}: arquivo ${v}, recalculado ${c.fields[k].value}`);
  if (diffs.length) warnings.push(`Valores recalculados diferem do arquivo: ${diffs.slice(0, 5).join("; ")}.`);
  const sheet = await prisma.sheet.create({ data: { userId: user.id, name: s.name, system: s.system, version: s.version, kind: s.kind, status: s.status, doc: s.doc, sessionState: s.sessionState, sources: { ...s.sources, books, template } } });
  return json({ id: sheet.id, warnings }, 201);
});
