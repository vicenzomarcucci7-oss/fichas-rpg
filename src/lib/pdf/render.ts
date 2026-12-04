/**
 * Exportação PDF A4.
 * - Layouts próprios (quando a mesa não cadastrou PDF para o tipo de ficha), colorido ou econômico P&B.
 * - Modelos cadastrados: PDF preenchível (campos AcroForm) ou estático (mapa de posições).
 * - Textos que não cabem vão para páginas complementares.
 */
import { PDFDocument, PDFFont, PDFPage, StandardFonts, rgb, PDFTextField, PDFCheckBox, PDFRef, PDFName, type RGB } from "pdf-lib";
import type { SheetDoc } from "@/rules/doc";
import { RULE_VERSIONS, SHEET_KINDS } from "@/rules/doc";
import type { Computed } from "@/rules/computed";
import { sheetValues, mappableKeys } from "@/lib/templates";

export const A4 = { w: 595.28, h: 841.89 };
export type PdfMode = "cor" | "eco";
export type StaticBox = { page: number; x: number; y: number; w: number; h: number; size?: number };
export type MappingEntry = { field?: string; page?: number; x?: number; y?: number; w?: number; h?: number; size?: number };
export type TemplateInput = { mode: "preenchivel" | "estatico"; bytes: Uint8Array; mapping: Record<string, MappingEntry>; name: string; revision: number };
export type SourcesInfo = { template?: { name: string; revision: number }; books: { title: string; revision: number; edition?: string }[]; presetName?: string };

// ---------- texto seguro para fontes padrão (WinAnsi) ----------
const WINANSI_EXTRA = "€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ";
const TRANSLIT: Record<string, string> = { "→": "->", "←": "<-", "≥": ">=", "≤": "<=", "✓": "x", "✔": "x", "×": "x", "−": "-", "≈": "~", "★": "*", "☐": "[ ]", "☑": "[x]", "\t": "  " };
export function safe(s: string): string {
  let out = "";
  for (const ch of s ?? "") {
    const code = ch.codePointAt(0)!;
    if (ch === "\n") out += ch;
    else if (TRANSLIT[ch] !== undefined) out += TRANSLIT[ch];
    else if ((code >= 0x20 && code <= 0x7e) || (code >= 0xa0 && code <= 0xff) || WINANSI_EXTRA.includes(ch)) out += ch;
    else out += "?";
  }
  return out;
}

export function wrap(text: string, font: PDFFont, size: number, width: number): string[] {
  const lines: string[] = [];
  for (const para of safe(text).split("\n")) {
    if (!para.trim()) { lines.push(""); continue; }
    let cur = "";
    for (const word of para.split(/\s+/)) {
      const tryLine = cur ? `${cur} ${word}` : word;
      if (font.widthOfTextAtSize(tryLine, size) <= width) cur = tryLine;
      else {
        if (cur) lines.push(cur);
        // palavra maior que a largura: quebra à força
        let w = word;
        while (font.widthOfTextAtSize(w, size) > width && w.length > 1) {
          let i = w.length;
          while (i > 1 && font.widthOfTextAtSize(w.slice(0, i), size) > width) i--;
          lines.push(w.slice(0, i));
          w = w.slice(i);
        }
        cur = w;
      }
    }
    lines.push(cur);
  }
  return lines;
}

type Theme = { ink: RGB; accent: RGB; accent2: RGB; paper: RGB | null; band: RGB | null; bandText: RGB; muted: RGB; box: RGB | null; kicker?: RGB };
function theme(system: string, mode: PdfMode): Theme {
  if (mode === "eco") return { ink: rgb(0, 0, 0), accent: rgb(0, 0, 0), accent2: rgb(0.25, 0.25, 0.25), paper: null, band: null, bandText: rgb(0, 0, 0), muted: rgb(0.35, 0.35, 0.35), box: null };
  if (system === "op")
    return { ink: rgb(0.12, 0.12, 0.12), accent: rgb(0.48, 0.07, 0.07), accent2: rgb(0.3, 0.3, 0.3), paper: rgb(0.93, 0.92, 0.89), band: rgb(0.17, 0.17, 0.17), bandText: rgb(0.95, 0.94, 0.9), kicker: rgb(0.93, 0.55, 0.52), muted: rgb(0.38, 0.36, 0.33), box: rgb(0.98, 0.97, 0.95) };
  return { ink: rgb(0.1, 0.16, 0.12), accent: rgb(0.72, 0.45, 0.2), accent2: rgb(0.12, 0.23, 0.18), paper: rgb(0.97, 0.94, 0.88), band: rgb(0.12, 0.23, 0.18), bandText: rgb(0.97, 0.94, 0.88), muted: rgb(0.36, 0.33, 0.27), box: rgb(1, 0.99, 0.96) };
}

class Canvas {
  page!: PDFPage;
  y = 0;
  constructor(public pdf: PDFDocument, public font: PDFFont, public bold: PDFFont, public t: Theme, public footer: string) {}
  newPage() {
    this.page = this.pdf.addPage([A4.w, A4.h]);
    if (this.t.paper) this.page.drawRectangle({ x: 0, y: 0, width: A4.w, height: A4.h, color: this.t.paper });
    this.page.drawText(safe(this.footer), { x: 36, y: 18, size: 7, font: this.font, color: this.t.muted });
    this.y = 40;
    return this.page;
  }
  /** coordenadas a partir do topo */
  text(s: string, x: number, top: number, size = 9, opts: { bold?: boolean; color?: RGB; maxW?: number } = {}) {
    const f = opts.bold ? this.bold : this.font;
    let str = safe(s);
    if (opts.maxW) while (str.length > 1 && f.widthOfTextAtSize(str, size) > opts.maxW) str = str.slice(0, -2) + "…";
    this.page.drawText(str, { x, y: A4.h - top - size, size, font: f, color: opts.color ?? this.t.ink });
  }
  center(s: string, x: number, w: number, top: number, size: number, bold = false, color?: RGB) {
    const f = bold ? this.bold : this.font;
    let str = safe(s);
    while (str.length > 1 && f.widthOfTextAtSize(str, size) > w - 2) str = str.slice(0, -2) + "…";
    const tw = f.widthOfTextAtSize(str, size);
    this.page.drawText(str, { x: x + (w - tw) / 2, y: A4.h - top - size, size, font: f, color: color ?? this.t.ink });
  }
  box(x: number, top: number, w: number, h: number, opts: { fill?: RGB | null; border?: RGB; bw?: number } = {}) {
    this.page.drawRectangle({ x, y: A4.h - top - h, width: w, height: h, color: opts.fill === undefined ? this.t.box ?? undefined : opts.fill ?? undefined, borderColor: opts.border ?? this.t.accent2, borderWidth: opts.bw ?? 0.8 });
  }
  check(x: number, top: number, on: boolean, s = 7) {
    this.page.drawRectangle({ x, y: A4.h - top - s, width: s, height: s, borderColor: this.t.ink, borderWidth: 0.7, color: on ? this.t.accent2 : undefined });
  }
  line(x1: number, top: number, x2: number, color?: RGB, w = 0.8) {
    this.page.drawLine({ start: { x: x1, y: A4.h - top }, end: { x: x2, y: A4.h - top }, thickness: w, color: color ?? this.t.accent });
  }
  header(title: string, subtitle: string, kindLabel: string) {
    if (this.t.band) this.page.drawRectangle({ x: 0, y: A4.h - 70, width: A4.w, height: 70, color: this.t.band });
    else this.line(28, 70, A4.w - 28, this.t.ink, 1.5);
    this.text(kindLabel.toUpperCase(), 32, 12, 8, { color: this.t.band ? (this.t.kicker ?? this.t.accent) : this.t.muted, bold: true });
    this.text(title, 32, 24, 20, { bold: true, color: this.t.bandText, maxW: A4.w - 64 });
    this.text(subtitle, 32, 50, 10, { color: this.t.band ? this.t.bandText : this.t.muted, maxW: A4.w - 64 });
  }
  /** Fluxo de texto com quebra de página automática; retorna se teve que pular página */
  flow(title: string, body: string, opts: { size?: number; x?: number; w?: number } = {}) {
    const size = opts.size ?? 9;
    const x = opts.x ?? 36;
    const w = opts.w ?? A4.w - 72;
    const lh = size * 1.3;
    if (this.y > A4.h - 80) this.newPage();
    if (title) {
      this.text(title, x, this.y, 11, { bold: true, color: this.t.accent });
      this.y += 15;
      this.line(x, this.y - 2, x + w, this.t.accent, 0.6);
      this.y += 4;
    }
    for (const ln of wrap(body || "—", this.font, size, w)) {
      if (this.y + lh > A4.h - 36) this.newPage();
      // linhas que começam com "Nome." ficam em negrito até o ponto
      const m = /^([^.]{2,80}\.)( .*)?$/.exec(ln);
      if (m && /^[A-ZÀ-Ú]/.test(ln) && ln.length > 0) {
        this.text(m[1], x, this.y, size, { bold: true });
        if (m[2]) this.text(m[2].trimStart(), x + this.bold.widthOfTextAtSize(safe(m[1] + " "), size), this.y, size);
      } else this.text(ln, x, this.y, size);
      this.y += lh;
    }
    this.y += 8;
  }
}

function footerText(doc: SheetDoc) {
  return `${SHEET_KINDS[doc.kind].label} · ${RULE_VERSIONS[doc.version].label} · gerado por Fichas RPG`;
}

function featuresBlock(c: Computed, cats?: string[]) {
  return c.features
    .filter((f) => !cats || cats.includes(f.category))
    .map((f) => {
      const extra = [f.cost && `Custo: ${f.cost}`, f.duration && `Duração: ${f.duration}`, f.limits && `Limites: ${f.limits}`, f.recovery && `Recuperação: ${f.recovery}`].filter(Boolean).join(" · ");
      const cite = f.citation ? ` [Fonte: ${f.citation.bookTitle}, pág. do arquivo ${f.citation.pageIndex}${f.citation.printedLabel ? `, impressa ${f.citation.printedLabel}` : ""}]` : "";
      return `${f.name}${f.homebrew ? " (homebrew" + (f.approvedAsHouseRule ? ", aprovada como regra da casa)" : ")") : ""}. ${f.text}${extra ? ` (${extra})` : ""}${cite}`;
    })
    .join("\n");
}

function appendixSections(doc: SheetDoc, c: Computed, sources: SourcesInfo): { title: string; body: string }[] {
  const s: { title: string; body: string }[] = [];
  const overrides = Object.entries(c.fields).filter(([, f]) => f.override).map(([, f]) => `${f.label}: ${f.override!.value} (calculado: ${f.computed ?? "—"}). Motivo: ${f.override!.reason}`);
  if (overrides.length) s.push({ title: "Ajustes manuais do mestre", body: overrides.join("\n") });
  const manual = Object.entries(doc.manual).map(([k, m]) => `${k}: ${m.value} — origem: ${m.origin}`);
  if (manual.length) s.push({ title: "Valores preenchidos manualmente (regras sem cálculo automático)", body: manual.join("\n") });
  if (c.pending.length) s.push({ title: "Pendências", body: c.pending.map((p) => `${p.label}. ${p.message}`).join("\n") });
  if (c.assumptions.length) s.push({ title: "Estimativas e premissas", body: c.assumptions.join("\n") });
  if (doc.adaptation?.notes.length)
    s.push({ title: `Como a referência virou ficha${doc.adaptation.reference ? ` (${doc.adaptation.reference})` : ""}`, body: (doc.adaptation.isRealPerson ? "Representação fictícia para RPG.\n" : "") + doc.adaptation.notes.map((n) => `${n.trait} -> ${n.result} [${n.kind}${n.homebrew ? ", homebrew" : ""}]`).join("\n") });
  const src = [
    sources.presetName && `Conjunto da mesa: ${sources.presetName}`,
    sources.template && `Modelo de ficha: ${sources.template.name} (revisão ${sources.template.revision})`,
    ...sources.books.map((b) => `Livro: ${b.title}${b.edition ? ` – ${b.edition}` : ""} (revisão ${b.revision})`),
  ].filter(Boolean);
  s.push({ title: "Fontes usadas", body: src.join("\n") || "Base integrada de regras" });
  return s;
}

// ======================= LAYOUTS PRÓPRIOS =======================
function drawDndPc(cv: Canvas, doc: Extract<SheetDoc, { kind: "dnd_pc" }>, c: Computed) {
  cv.newPage();
  cv.header(c.title, c.subtitle + (doc.player ? ` · Jogador: ${doc.player}` : ""), "Personagem de D&D");
  const t = cv.t;
  let top = 84;
  // atributos (coluna esquerda)
  c.abilities.forEach((a, i) => {
    const y = top + i * 62;
    cv.box(30, y, 66, 56);
    cv.center(a.label.toUpperCase(), 30, 66, y + 4, 6.5, true, t.muted);
    cv.center(a.display, 30, 66, y + 15, 18, true);
    cv.center(String(a.score), 30, 66, y + 39, 9);
  });
  // resistências e perícias (coluna do meio)
  let y = top;
  const mx = 106;
  cv.text("TESTES DE RESISTÊNCIA", mx, y, 7.5, { bold: true, color: t.accent });
  y += 11;
  for (const s of c.saves) {
    cv.check(mx, y + 1, !!s.grade);
    cv.text(`${s.display}  ${s.label}`, mx + 11, y, 8);
    y += 11;
  }
  y += 6;
  cv.text("PERÍCIAS", mx, y, 7.5, { bold: true, color: t.accent });
  y += 11;
  for (const s of c.skills) {
    cv.check(mx, y + 1, !!s.grade);
    if (s.grade === "especialista") cv.check(mx + 8, y + 1, true, 5);
    cv.text(`${s.display}  ${s.label} (${s.attr})`, mx + 14, y, 8);
    y += 10.6;
  }
  // combate (coluna direita)
  const rx = 290;
  const stats: [string, string][] = [["CA", c.fields.ac.display], ["Iniciativa", c.fields.init.display], ["Proficiência", c.fields.pb.display], ["Percepção passiva", c.fields.passive.display]];
  stats.forEach(([l, v], i) => {
    const x = rx + i * 68;
    cv.box(x, top, 62, 44);
    cv.center(l.toUpperCase(), x, 62, top + 4, 6, true, t.muted);
    cv.center(v, x, 62, top + 17, 16, true);
  });
  cv.box(rx, top + 52, 130, 50);
  cv.text("PONTOS DE VIDA MÁXIMOS", rx + 6, top + 56, 6.5, { bold: true, color: t.muted });
  cv.text(c.fields.hp.display, rx + 6, top + 70, 20, { bold: true });
  cv.box(rx + 136, top + 52, 130, 50);
  cv.text("DESLOCAMENTO", rx + 142, top + 56, 6.5, { bold: true, color: t.muted });
  cv.text(c.fields.speed.display, rx + 142, top + 72, 10, { bold: true, maxW: 118 });
  cv.text(`Dados de vida: ${c.fields.hitDice?.display ?? "—"}`, rx + 142, top + 88, 7.5, { color: t.muted });
  // PV atual (em branco para lápis)
  cv.box(rx, top + 108, 266, 30);
  cv.text("PV ATUAIS / TEMPORÁRIOS (lápis)", rx + 6, top + 111, 6.5, { bold: true, color: t.muted });
  // ataques
  let ay = top + 148;
  cv.text("ATAQUES", rx, ay, 7.5, { bold: true, color: t.accent });
  ay += 12;
  cv.text("Nome", rx, ay, 7, { bold: true, color: t.muted });
  cv.text("Bônus", rx + 110, ay, 7, { bold: true, color: t.muted });
  cv.text("Dano / notas", rx + 145, ay, 7, { bold: true, color: t.muted });
  ay += 10;
  for (const a of c.attacks.slice(0, 6)) {
    cv.text(a.name, rx, ay, 8, { maxW: 106 });
    cv.text(a.hit, rx + 110, ay, 8, { bold: true });
    cv.text(`${a.damage}${a.notes ? ` · ${a.notes}` : ""}`, rx + 145, ay, 7, { maxW: 120 });
    ay += 11;
  }
  if (!c.attacks.length) { cv.text("—", rx, ay, 8); ay += 11; }
  // recursos
  ay += 6;
  cv.text("RECURSOS", rx, ay, 7.5, { bold: true, color: t.accent });
  ay += 11;
  for (const r of c.resources.slice(0, 6)) {
    cv.text(`${r.label}: ${r.max}  (${r.recovery})`, rx, ay, 7.5, { maxW: 266 });
    for (let i = 0; i < Math.min(r.max, 12); i++) cv.check(rx + 268 - (Math.min(r.max, 12) - i) * 9, ay + 1, false, 6);
    ay += 11;
  }
  if (!c.resources.length) { cv.text("—", rx, ay, 8); ay += 11; }
  // conjuração
  if (c.spellcasting) {
    ay += 6;
    const sc = c.spellcasting;
    cv.text("CONJURAÇÃO", rx, ay, 7.5, { bold: true, color: t.accent });
    ay += 11;
    cv.text(`Atributo ${sc.ability} · CD ${sc.dc.display} · Ataque ${sc.attack.display}${sc.cantrips ? ` · Truques ${sc.cantrips.display}` : ""}${sc.prepared ? ` · Preparadas ${sc.prepared.pending ? "(pendente)" : sc.prepared.display}` : ""}`, rx, ay, 7.5, { maxW: 266 });
    ay += 11;
    const slots = sc.slots.map((s) => `${s.level}º:${s.total}`).join("  ");
    cv.text(`Espaços: ${slots || "—"}${sc.pactSlots ? `  Pacto: ${sc.pactSlots.total}× ${sc.pactSlots.level}º` : ""}`, rx, ay, 7.5, { maxW: 266 });
    ay += 11;
  }
  // traços resumidos
  cv.y = Math.max(y, ay) + 10;
  const short = c.features.map((f) => f.name).join(" · ");
  cv.flow("Habilidades (descrição completa nas páginas seguintes)", short, { size: 8 });
  cv.flow("Equipamento", doc.build.equipment || "—", { size: 8 });
  if (doc.build.languages) cv.flow("Idiomas e proficiências", doc.build.languages, { size: 8 });
  // página complementar
  cv.newPage();
  cv.header(c.title, "Habilidades, magias e anotações", "Página complementar");
  cv.y = 84;
  cv.flow("Habilidades e características", featuresBlock(c, ["habilidade", "traco", "poder", "acao", "acao_bonus", "reacao", "equipamento"]));
  const spells = featuresBlock(c, ["magia"]);
  if (spells) cv.flow("Magias", spells);
}

function drawStatBlock(cv: Canvas, doc: SheetDoc, c: Computed, kindLabel: string) {
  cv.newPage();
  cv.header(c.title, c.subtitle, kindLabel);
  const t = cv.t;
  cv.y = 84;
  const lines: [string, string][] = doc.kind === "dnd_monster"
    ? [["Classe de Armadura", c.fields.ac.display], ["Pontos de Vida", `${c.fields.hp.display} (${c.fields.hitDice.display})`], ["Deslocamento", c.fields.speed.display], ["Iniciativa", c.fields.init.display]]
    : [["Defesa", c.fields.defesa.display], ["Pontos de Vida", c.fields.pv.display], ["Deslocamento", c.fields.deslocamento.display], ["VD", c.fields.vd.display]];
  for (const [l, v] of lines) {
    cv.text(`${l} `, 36, cv.y, 10, { bold: true, color: t.accent2 });
    cv.text(v, 36 + cv.bold.widthOfTextAtSize(safe(l + " "), 10), cv.y, 10);
    cv.y += 14;
  }
  cv.line(36, cv.y + 2, A4.w - 36);
  cv.y += 10;
  const n = c.abilities.length;
  const cw = (A4.w - 72) / n;
  c.abilities.forEach((a, i) => {
    cv.center(a.label.slice(0, 3).toUpperCase(), 36 + i * cw, cw, cv.y, 8, true, t.accent2);
    cv.center(doc.system === "dnd" ? `${a.score} (${a.display})` : a.display, 36 + i * cw, cw, cv.y + 12, 11, true);
  });
  cv.y += 32;
  cv.line(36, cv.y, A4.w - 36);
  cv.y += 8;
  const extra: string[] = [];
  if (c.saves.length) extra.push(`Testes de resistência: ${c.saves.map((s) => `${s.attr} ${s.display}`).join(", ")}`);
  if (c.skills.length && doc.system === "dnd") extra.push(`Perícias: ${c.skills.map((s) => `${s.label} ${s.display}`).join(", ")}`);
  for (const i of c.info) extra.push(`${i.label}: ${i.value}`);
  if (doc.kind === "dnd_monster") extra.push(`Nível de desafio: ${c.fields.cr.display} · Bônus de proficiência ${c.fields.pb.display}`);
  if (doc.kind === "op_threat" && c.fields.presence) extra.push(`Presença Perturbadora: ${c.fields.presence.display}`);
  cv.flow("", extra.join("\n"), { size: 9 });
  const sug = doc.kind === "dnd_monster"
    ? `Ataque ${c.fields.attack.display} · Dano por rodada ~${c.fields.dpr.display} · CD ${c.fields.dc.display}`
    : `Ataque ${c.fields.attack.display} · Dano ${c.fields.damage.display} · DT ${c.fields.dt.display}`;
  cv.flow("Referência de combate (estimativa)", sug, { size: 8.5 });
  const traits = featuresBlock(c, ["traco", "habilidade", "poder", "equipamento", "ritual", "magia"]);
  if (traits) cv.flow("Traços e habilidades", traits);
  const actions = featuresBlock(c, ["acao"]);
  cv.flow("Ações", actions || "—");
  const bonus = featuresBlock(c, ["acao_bonus"]);
  if (bonus) cv.flow("Ações bônus", bonus);
  const reactions = featuresBlock(c, ["reacao"]);
  if (reactions) cv.flow("Reações", reactions);
  const legendary = featuresBlock(c, ["acao_lendaria"]);
  if (legendary || (doc.kind === "dnd_monster" && doc.build.isBoss))
    cv.flow("Ações lendárias", `${doc.kind === "dnd_monster" && doc.build.legendaryPerRound ? `A criatura pode realizar ${doc.build.legendaryPerRound} ações lendárias por rodada.\n` : ""}${legendary || "—"}`);
  if (doc.kind === "op_threat" && doc.build.enigma) cv.flow("Enigma de Medo", doc.build.enigma);
}

function drawOpAgent(cv: Canvas, doc: Extract<SheetDoc, { kind: "op_agent" }>, c: Computed) {
  cv.newPage();
  cv.header(c.title, c.subtitle + (doc.player ? ` · Jogador: ${doc.player}` : ""), "Dossiê · Agente da Ordem");
  const t = cv.t;
  const top = 84;
  // atributos em círculos
  c.abilities.forEach((a, i) => {
    const cx = 60 + i * 62;
    cv.page.drawCircle({ x: cx, y: A4.h - top - 28, size: 24, borderColor: t.accent, borderWidth: 1.4, color: t.box ?? undefined });
    cv.center(a.display, cx - 24, 48, top + 15, 18, true);
    cv.center(a.label.toUpperCase(), cx - 30, 60, top + 56, 6.5, true, t.muted);
  });
  // status
  const sx = 370;
  const st: [string, string][] = [["PV", c.fields.pv.display], ["PE", c.fields.pe.display], ["SAN", c.fields.san.display], ["DEFESA", c.fields.defesa.display]];
  st.forEach(([l, v], i) => {
    const x = sx + (i % 2) * 96;
    const y = top + Math.floor(i / 2) * 42;
    cv.box(x, y, 90, 38);
    cv.text(l, x + 6, y + 4, 7, { bold: true, color: t.accent });
    cv.text(v, x + 6, y + 15, 15, { bold: true });
    if (i < 3) cv.text("atual: ____", x + 46, y + 22, 7, { color: t.muted });
  });
  let y = top + 96;
  cv.text(`Limite de PE por turno: ${c.fields.peLimit.display} · DT de rituais: ${c.fields.ritualDT.display} · Deslocamento ${c.fields.deslocamento.display} · Carga ${c.fields.carga.display} espaços`, 36, y, 8.5, { maxW: A4.w - 72 });
  y += 16;
  // perícias em duas colunas
  cv.text("PERÍCIAS", 36, y, 8, { bold: true, color: t.accent });
  y += 12;
  const half = Math.ceil(c.skills.length / 2);
  c.skills.forEach((s, i) => {
    const col = i < half ? 0 : 1;
    const yy = y + (i % half) * 11;
    const x = 36 + col * 262;
    cv.check(x, yy + 1, !!s.grade);
    cv.text(`${s.label} (${s.attr})`, x + 11, yy, 8, { maxW: 120 });
    cv.text(s.grade ? s.grade : "", x + 135, yy, 7, { color: t.muted });
    cv.text(s.display, x + 185, yy, 8, { bold: true, maxW: 75 });
  });
  y += half * 11 + 10;
  cv.text("ATAQUES", 36, y, 8, { bold: true, color: t.accent });
  y += 12;
  for (const a of c.attacks.slice(0, 6)) {
    cv.text(a.name, 36, y, 8, { maxW: 140 });
    cv.text(a.hit, 180, y, 8, { bold: true });
    cv.text(`${a.damage}${a.notes ? ` · ${a.notes}` : ""}`, 290, y, 8, { maxW: 270 });
    y += 11;
  }
  if (!c.attacks.length) { cv.text("—", 36, y, 8); y += 11; }
  cv.y = y + 8;
  cv.flow("Inventário", doc.build.equipment || "—", { size: 8 });
  cv.newPage();
  cv.header(c.title, "Poderes, rituais e anotações", "Página complementar");
  cv.y = 84;
  cv.flow("Habilidades e poderes", featuresBlock(c, ["habilidade", "poder", "traco", "acao", "reacao", "acao_bonus", "equipamento"]));
  const rit = featuresBlock(c, ["ritual"]);
  if (rit) cv.flow("Rituais", rit);
}

async function baseDoc() {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  return { pdf, font, bold };
}

export async function renderBuiltin(doc: SheetDoc, c: Computed, sources: SourcesInfo, mode: PdfMode): Promise<Uint8Array> {
  const { pdf, font, bold } = await baseDoc();
  pdf.setTitle(safe(c.title));
  pdf.setLanguage("pt-BR");
  pdf.setCreator("Fichas RPG");
  const cv = new Canvas(pdf, font, bold, theme(doc.system, mode), footerText(doc));
  if (doc.kind === "dnd_pc") drawDndPc(cv, doc, c);
  else if (doc.kind === "op_agent") drawOpAgent(cv, doc, c);
  else drawStatBlock(cv, doc, c, SHEET_KINDS[doc.kind].label);
  const notes = [doc.concept && `Conceito: ${doc.concept}`, doc.appearance && `Aparência: ${doc.appearance}`, doc.notes].filter(Boolean).join("\n\n");
  if (notes) cv.flow("Anotações e história", notes);
  for (const s of appendixSections(doc, c, sources)) cv.flow(s.title, s.body, { size: 8 });
  return pdf.save();
}

// ======================= MODELOS CADASTRADOS =======================
function capacity(w: number, h: number, size: number, font: PDFFont, text: string) {
  const lines = wrap(text, font, size, w - 4);
  const max = Math.max(1, Math.floor((h - 2) / (size * 1.2)));
  return { lines, fits: lines.length <= max, max };
}

export async function renderWithTemplate(doc: SheetDoc, c: Computed, sources: SourcesInfo, tpl: TemplateInput): Promise<{ bytes: Uint8Array; overflow: string[]; unmapped: string[] }> {
  const pdf = await PDFDocument.load(tpl.bytes, { ignoreEncryption: true });
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const values = sheetValues(doc, c);
  const keys = mappableKeys(doc.kind);
  const overflow: { title: string; body: string }[] = [];
  const unmapped: string[] = [];
  const pages = pdf.getPages();

  if (tpl.mode === "preenchivel") {
    const form = pdf.getForm();
    for (const mk of keys) {
      const m = tpl.mapping[mk.key];
      const val = values[mk.key];
      if (!m?.field) { if (mk.essential) unmapped.push(mk.label); continue; }
      let fld;
      try { fld = form.getField(m.field); } catch { unmapped.push(`${mk.label} (campo "${m.field}" não existe mais)`); continue; }
      if (fld instanceof PDFCheckBox) { if (val === true) fld.check(); else fld.uncheck(); continue; }
      if (fld instanceof PDFTextField) {
        const text = typeof val === "string" ? safe(val) : val ? "X" : "";
        const w = fld.acroField.getWidgets()[0];
        const r = w?.getRectangle();
        const multiline = mk.type === "longo";
        let size = multiline ? 7 : 9;
        if (r) {
          if (!multiline) {
            while (size > 5 && font.widthOfTextAtSize(text, size) > r.width - 4) size -= 0.5;
            size = Math.min(size, Math.max(5, r.height * 0.7));
          } else {
            const cap = capacity(r.width, r.height, size, font, text);
            if (!cap.fits) {
              const keep = cap.lines.slice(0, Math.max(1, cap.max - 1)).join("\n");
              fld.enableMultiline();
              fld.setText(`${keep}\n(continua na página complementar)`);
              fld.setFontSize(size);
              overflow.push({ title: mk.label, body: typeof val === "string" ? val : "" });
              continue;
            }
            fld.enableMultiline();
          }
        }
        fld.setText(text);
        try { fld.setFontSize(size); } catch { /* campo sem DA */ }
      }
    }
    form.updateFieldAppearances(font);
    form.flatten();
    // o flatten pode deixar /Annots apontando para widgets removidos: limpa referências quebradas
    for (const pg of pdf.getPages()) {
      const annots = pg.node.Annots();
      if (!annots) continue;
      for (let i = annots.size() - 1; i >= 0; i--) {
        const ref = annots.get(i);
        if (ref instanceof PDFRef && !pdf.context.lookup(ref)) annots.remove(i);
      }
      if (annots.size() === 0) pg.node.delete(PDFName.of("Annots"));
    }
  } else {
    for (const mk of keys) {
      const m = tpl.mapping[mk.key];
      const val = values[mk.key];
      if (m?.page === undefined || m.x === undefined || m.y === undefined || !m.w || !m.h) { if (mk.essential) unmapped.push(mk.label); continue; }
      const page = pages[m.page - 1];
      if (!page) { unmapped.push(`${mk.label} (página ${m.page} inexistente)`); continue; }
      const ph = page.getHeight();
      if (mk.type === "caixa") {
        if (val === true) page.drawText("X", { x: m.x + m.w / 2 - 3, y: ph - m.y - m.h / 2 - 3.5, size: Math.min(10, m.h), font: bold, color: rgb(0, 0, 0) });
        continue;
      }
      const text = typeof val === "string" ? val : "";
      let size = m.size ?? (mk.type === "longo" ? 7.5 : 10);
      if (mk.type !== "longo") while (size > 5 && font.widthOfTextAtSize(safe(text), size) > m.w - 2) size -= 0.5;
      const cap = capacity(m.w, m.h, size, font, text);
      let lines = cap.lines;
      if (!cap.fits) {
        lines = [...cap.lines.slice(0, Math.max(1, cap.max - 1)), "(continua na página complementar)"];
        overflow.push({ title: mk.label, body: text });
      }
      lines.slice(0, cap.max).forEach((ln, i) => {
        page.drawText(ln, { x: m.x! + 2, y: ph - m.y! - size - i * size * 1.2 - 1, size, font, color: rgb(0.05, 0.05, 0.08) });
      });
    }
  }
  // páginas complementares (sempre incluem fontes e ajustes)
  const cv = new Canvas(pdf, font, bold, theme(doc.system, "eco"), footerText(doc) + ` · modelo: ${tpl.name} rev. ${tpl.revision}`);
  cv.newPage();
  cv.header(c.title, "Página complementar", "Continuação");
  cv.y = 84;
  for (const o of overflow) cv.flow(o.title, o.body);
  for (const s of appendixSections(doc, c, sources)) cv.flow(s.title, s.body, { size: 8 });
  return { bytes: await compact(pdf), overflow: overflow.map((o) => o.title), unmapped };
}

/** Copia as páginas para um documento novo: renumera objetos e evita referências quebradas deixadas pelo flatten. */
async function compact(pdf: PDFDocument): Promise<Uint8Array> {
  const out = await PDFDocument.create();
  const pages = await out.copyPages(pdf, pdf.getPageIndices());
  pages.forEach((p) => out.addPage(p));
  out.setTitle(pdf.getTitle() ?? "Ficha");
  out.setProducer("Fichas RPG");
  return out.save();
}

/** Lê campos AcroForm de um PDF (nome, tipo, página e retângulo). */
export async function inspectPdf(bytes: Uint8Array) {
  const pdf = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const pages = pdf.getPages();
  const pageSizes = pages.map((p) => ({ w: p.getWidth(), h: p.getHeight() }));
  const fields: { name: string; type: string; page: number; rect: { x: number; y: number; w: number; h: number } | null }[] = [];
  try {
    const form = pdf.getForm();
    for (const f of form.getFields()) {
      const type = f instanceof PDFTextField ? "text" : f instanceof PDFCheckBox ? "checkbox" : "outro";
      const w = f.acroField.getWidgets()[0];
      let page = 1;
      let rect = null;
      if (w) {
        const r = w.getRectangle();
        const pref = w.P();
        const idx = pref ? pages.findIndex((p) => p.ref === pref) : -1;
        page = idx >= 0 ? idx + 1 : 1;
        const ph = pageSizes[page - 1]?.h ?? A4.h;
        rect = { x: r.x, y: ph - r.y - r.height, w: r.width, h: r.height }; // topo-esquerda
      }
      fields.push({ name: f.getName(), type, page, rect });
    }
  } catch { /* sem formulário */ }
  return { pageCount: pages.length, pageSizes, fields };
}
