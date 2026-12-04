/** Regras de servidor para fichas, conjuntos de mesa e modelos. Sempre filtra pelo dono. */
import { prisma } from "./db";
import { notFound, HttpError } from "./http";
import { readStored, fileExists } from "./storage";
import { computeSheet } from "@/rules";
import { SessionStateSchema, SheetDocSchema, SourcesSchema, SHEET_KINDS, type SheetDoc, type SheetKind, type Sources } from "@/rules/doc";
import { BUILTIN_TEMPLATES, BUILTIN_REVISION } from "./templates";
import { renderBuiltin, renderWithTemplate, type PdfMode, type MappingEntry } from "./pdf/render";

export async function getOwnedSheet(userId: string, id: string) {
  const s = await prisma.sheet.findFirst({ where: { id, userId } });
  if (!s) notFound("Ficha");
  return s;
}

export function parseSheet(s: { doc: unknown; sessionState: unknown; sources: unknown }) {
  return {
    doc: SheetDocSchema.parse(s.doc),
    session: SessionStateSchema.parse(s.sessionState ?? {}),
    sources: SourcesSchema.parse(s.sources ?? { books: [] }),
  };
}

export type HouseRules = { hpMethod?: "media" | "rolado"; aiRules?: "livros" | "casa"; variants?: Record<string, boolean>; conflicts?: Record<string, { bookId: string; title: string }> };

/** Conjunto padrão da mesa para o sistema/versão (ou o primeiro disponível). */
export async function defaultPreset(userId: string, system: string, version?: string) {
  const where = { userId, system, ...(version ? { version } : {}) };
  return (await prisma.tablePreset.findFirst({ where: { ...where, isDefault: true } })) ?? (await prisma.tablePreset.findFirst({ where, orderBy: { updatedAt: "desc" } }));
}

/** Resolve o modelo de ficha: o do conjunto da mesa se válido para o tipo; senão o layout próprio. */
export async function resolveTemplate(userId: string, kind: SheetKind, templateId?: string | null) {
  if (templateId && !templateId.startsWith("builtin:")) {
    const t = await prisma.sheetTemplate.findFirst({ where: { id: templateId, userId, sheetKind: kind } });
    if (t) return { id: t.id, name: t.name, revision: t.revision, row: t };
  }
  const b = BUILTIN_TEMPLATES.find((x) => x.sheetKind === kind)!;
  return { id: b.id, name: b.name, revision: BUILTIN_REVISION, row: null };
}

export async function buildSources(userId: string, kind: SheetKind, opts: { presetId?: string | null; bookIds?: string[]; templateId?: string | null }): Promise<Sources> {
  const preset = opts.presetId ? await prisma.tablePreset.findFirst({ where: { id: opts.presetId, userId } }) : null;
  const tplId = opts.templateId ?? ((preset?.templates as Record<string, string> | undefined)?.[kind] ?? null);
  const tpl = await resolveTemplate(userId, kind, tplId);
  const ids = opts.bookIds ?? ((preset?.bookIds as string[]) ?? []);
  const books = ids.length ? await prisma.book.findMany({ where: { userId, id: { in: ids }, system: SHEET_KINDS[kind].system } }) : [];
  return {
    presetId: preset?.id ?? null,
    presetName: preset?.name,
    template: { id: tpl.id, name: tpl.name, revision: tpl.revision },
    books: books.map((b) => ({ id: b.id, title: b.title, revision: b.revision, edition: b.edition, category: b.category })),
    rulesBase: SHEET_KINDS[kind].system === "dnd" ? "SRD 5.1/5.2 integrado" : "Ordem Paranormal – fórmulas implementadas",
  };
}

export async function exportPdf(userId: string, doc: SheetDoc, sources: Sources, mode: PdfMode): Promise<{ bytes: Uint8Array; info: { template: string; overflow: string[]; unmapped: string[]; fallback?: string } }> {
  const c = computeSheet(doc);
  const srcInfo = { template: sources.template ? { name: sources.template.name, revision: sources.template.revision } : undefined, books: sources.books, presetName: sources.presetName };
  const tpl = sources.template && !sources.template.id.startsWith("builtin:") ? await prisma.sheetTemplate.findFirst({ where: { id: sources.template.id, userId } }) : null;
  if (mode === "eco" || !tpl) {
    const fallback = sources.template && !sources.template.id.startsWith("builtin:") && !tpl ? "O modelo associado não está mais disponível; usado o layout próprio." : mode === "eco" && tpl ? "Versão econômica usa o layout próprio em preto e branco." : undefined;
    return { bytes: await renderBuiltin(doc, c, srcInfo, mode), info: { template: "layout próprio", overflow: [], unmapped: [], fallback } };
  }
  if (!(await fileExists(tpl.filePath))) throw new HttpError(409, "Arquivo do modelo de ficha ausente no armazenamento. Reenvie o PDF em 'Modelos de ficha'.");
  const bytes = new Uint8Array(await readStored(tpl.filePath));
  const r = await renderWithTemplate(doc, c, { ...srcInfo, template: { name: tpl.name, revision: tpl.revision } }, { mode: tpl.mode as "preenchivel" | "estatico", bytes, mapping: tpl.mapping as Record<string, MappingEntry>, name: tpl.name, revision: tpl.revision });
  return { bytes: r.bytes, info: { template: tpl.name, overflow: r.overflow, unmapped: r.unmapped } };
}

export function sheetSummary(s: { id: string; name: string; system: string; version: string; kind: string; status: string; updatedAt: Date; doc: unknown; originSheetId: string | null }) {
  let subtitle = "";
  try {
    subtitle = computeSheet(SheetDocSchema.parse(s.doc)).subtitle;
  } catch {
    subtitle = "(documento inválido)";
  }
  return { id: s.id, name: s.name, system: s.system, version: s.version, kind: s.kind, status: s.status, updatedAt: s.updatedAt.toISOString(), subtitle, originSheetId: s.originSheetId };
}
