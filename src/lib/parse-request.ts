/**
 * Interpretação determinística (sem IA) de pedidos diretos, ex.:
 * "Crie o Zoro como agente de Ordem Paranormal com 35% de NEX".
 * Retorna o que foi entendido e as perguntas que faltam.
 */
import type { SheetKind, SystemId } from "@/rules/doc";

export type ParsedRequest = {
  text: string;
  system: SystemId | null;
  kind: SheetKind | null;
  intent: "jogar" | "enfrentar" | null;
  reference: string | null;
  level: number | null;
  nex: number | null;
  vd: number | null;
  cr: string | null;
  party: { size: number; level: number } | null;
  element: string | null;
  threatType: "criatura" | "humano" | null;
  missing: ("system" | "intent")[];
  questions: string[];
};

const NUM_WORDS: Record<string, number> = { um: 1, uma: 1, dois: 2, duas: 2, "três": 3, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8 };
const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export function parseRequest(text: string): ParsedRequest {
  const t = norm(text);
  const r: ParsedRequest = { text, system: null, kind: null, intent: null, reference: null, level: null, nex: null, vd: null, cr: null, party: null, element: null, threatType: null, missing: [], questions: [] };

  if (/ordem paranormal|\bop\b|\bnex\b|agente|ritual|paranormal|\bvd\b/.test(t)) r.system = "op";
  if (/d&d|\bdnd\b|dungeons|\b5e\b|barbaro|mago|clerigo|paladino|ladino|druida|bardo|feiticeiro|bruxo|patrulheiro|guerreiro|monge|golias|\bnd\b|nivel de desafio/.test(t)) r.system = r.system ?? "dnd";
  if (/\bd&d\b|\bdnd\b|dungeons/.test(t)) r.system = "dnd";

  const nex = /(\d{1,2})\s*%\s*(?:de\s*)?nex|nex\s*(?:de\s*)?(\d{1,2})\s*%?/.exec(t);
  if (nex) r.nex = Number(nex[1] ?? nex[2]);
  const lvl = /n[ií]vel\s*(\d{1,2})(?!\s*personagens)/.exec(t) ?? /(\d{1,2})[ºo°]?\s*n[ií]vel/.exec(t);
  const party = /(\d+|um|uma|dois|duas|tres|três|quatro|cinco|seis|sete|oito)\s+(?:personagens|jogadores|herois)\s+(?:de\s+)?n[ií]vel\s*(\d{1,2})/.exec(t);
  if (party) r.party = { size: NUM_WORDS[party[1]] ?? Number(party[1]), level: Number(party[2]) };
  if (lvl && !(party && lvl.index >= party.index)) r.level = Number(lvl[1]);
  const vd = /\bvd\s*(\d{1,3})/.exec(t);
  if (vd) r.vd = Number(vd[1]);
  const cr = /\bnd\s*(\d{1,2}(?:\/\d)?)/.exec(t);
  if (cr) r.cr = cr[1];
  const el = /\b(sangue|morte|conhecimento|energia|medo)\b/.exec(t);
  if (el && r.system === "op") r.element = el[1];

  // intenção: jogar com ele ou enfrentá-lo
  if (/enfrent|inimigo|vilao|chefe|boss|monstro|ameaca|criatura|adversario|\bvd\b|\bnd\b|para (?:o|um) grupo|personagens de nivel/.test(t)) r.intent = "enfrentar";
  if (/jogar|personagem|agente|\bnex\b|como jogador|nivel \d/.test(t) && !/monstro|ameaca|criatura|chefe/.test(t)) r.intent = r.intent ?? "jogar";

  if (r.system === "op") {
    if (r.intent === "enfrentar") r.kind = "op_threat";
    else if (r.intent === "jogar") r.kind = "op_agent";
    if (/humano|cultista|capanga|seguranca|mercenario/.test(t) && r.kind === "op_threat") r.threatType = "humano";
    else if (r.kind === "op_threat") r.threatType = "criatura";
  } else if (r.system === "dnd") {
    if (r.intent === "enfrentar") r.kind = "dnd_monster";
    else if (r.intent === "jogar") r.kind = "dnd_pc";
  }

  // referência: nome próprio após "crie/gere/faça (o|a|um|uma)"
  const ref = /(?:[Cc]rie|[Cc]riar|[Gg]ere|[Gg]erar|[Ff]a[cç]a|[Mm]onte|[Mm]ontar|[Qq]uero)\s+(?:o|a|os|as|um|uma)?\s*([A-ZÀ-Ú][\wÀ-ú'.-]*(?:\s+(?:de|da|do|dos|das|[A-ZÀ-Ú][\wÀ-ú'.-]*))*)/.exec(text);
  if (ref) {
    const name = ref[1].replace(/\s+(de|da|do|dos|das)$/i, "").trim();
    const generic = /^(Personagem|Agente|Monstro|Ficha|Criatura|Ameaça|Chefe|Um|Uma|D&D|Ordem)$/i;
    if (!generic.test(name.split(" ")[0])) r.reference = name;
  }

  if (!r.system) {
    r.missing.push("system");
    r.questions.push("Em qual sistema? Dungeons & Dragons ou Ordem Paranormal?");
  }
  if (!r.intent) {
    r.missing.push("intent");
    r.questions.push(r.reference ? `Você quer jogar com ${r.reference} ou enfrentá-lo(a)?` : "Você quer jogar com essa criação ou enfrentá-la?");
  }
  return r;
}
