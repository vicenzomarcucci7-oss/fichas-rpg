/**
 * Gera arquivos de DEMONSTRAÇÃO em ./demo-assets (conteúdo fictício e original, apenas para testes):
 *  - ficha-dnd-personagem-PREENCHIVEL-DEMO.pdf  (PDF com campos AcroForm)
 *  - ficha-op-agente-ESTATICA-DEMO.pdf          (PDF sem campos, para mapeamento por posição)
 *  - livro-dnd-basico-DEMO.pdf                  (texto + numeração impressa deslocada)
 *  - livro-dnd-suplemento-DEMO.pdf              (inclui página só-imagem para OCR e página ilegível)
 *  - livro-op-basico-DEMO.pdf
 * Nada aqui reproduz texto de livros comerciais.
 */
import { PDFDocument, StandardFonts, rgb, PDFFont, PDFPage } from "pdf-lib";
import { mkdirSync, writeFileSync, readFileSync, mkdtempSync, rmSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import path from "node:path";

const OUT = path.resolve("demo-assets");
mkdirSync(OUT, { recursive: true });
const A4: [number, number] = [595.28, 841.89];

function wrapLines(text: string, font: PDFFont, size: number, width: number) {
  const out: string[] = [];
  for (const para of text.split("\n")) {
    let cur = "";
    for (const w of para.split(" ")) {
      const t = cur ? cur + " " + w : w;
      if (font.widthOfTextAtSize(t, size) > width) { out.push(cur); cur = w; } else cur = t;
    }
    out.push(cur);
  }
  return out;
}

function textPage(page: PDFPage, font: PDFFont, bold: PDFFont, title: string, body: string, printed?: string) {
  page.drawText("DEMONSTRAÇÃO – conteúdo fictício para testes", { x: 40, y: 815, size: 7, font, color: rgb(0.5, 0.1, 0.1) });
  page.drawText(title, { x: 50, y: 770, size: 18, font: bold });
  let y = 740;
  for (const ln of wrapLines(body, font, 11, 495)) {
    page.drawText(ln, { x: 50, y, size: 11, font });
    y -= 15;
  }
  if (printed) page.drawText(printed, { x: 290, y: 30, size: 10, font });
}

async function book(file: string, title: string, pages: { title: string; body: string }[], firstPrinted: number, extras?: (pdf: PDFDocument) => Promise<void>) {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const cover = pdf.addPage(A4);
  cover.drawText("DEMONSTRAÇÃO", { x: 50, y: 700, size: 14, font: bold, color: rgb(0.5, 0.1, 0.1) });
  cover.drawText(title, { x: 50, y: 650, size: 24, font: bold });
  cover.drawText("Conteúdo fictício escrito para testar o sistema de fichas.", { x: 50, y: 620, size: 12, font });
  pages.forEach((p, i) => textPage(pdf.addPage(A4), font, bold, p.title, p.body, String(firstPrinted + i)));
  if (extras) await extras(pdf);
  writeFileSync(path.join(OUT, file), await pdf.save());
  console.log("gerado", file);
}

/** Cria uma página só com imagem (texto rasterizado) para exigir OCR. */
async function imagePageFromText(pdf: PDFDocument, title: string, body: string, printed: string) {
  const tmp = mkdtempSync(path.join(tmpdir(), "demo-"));
  try {
    const src = await PDFDocument.create();
    const font = await src.embedFont(StandardFonts.Helvetica);
    const bold = await src.embedFont(StandardFonts.HelveticaBold);
    textPage(src.addPage(A4), font, bold, title, body, printed);
    writeFileSync(path.join(tmp, "s.pdf"), await src.save());
    execFileSync("pdftoppm", ["-r", "150", "-png", "-singlefile", path.join(tmp, "s.pdf"), path.join(tmp, "img")]);
    const png = await pdf.embedPng(readFileSync(path.join(tmp, "img.png")));
    const page = pdf.addPage(A4);
    page.drawImage(png, { x: 0, y: 0, width: A4[0], height: A4[1] });
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

async function illegiblePage(pdf: PDFDocument) {
  // página com manchas e sem texto legível
  const page = pdf.addPage(A4);
  for (let i = 0; i < 400; i++) {
    const x = (i * 97) % 560, y = (i * 53) % 800;
    page.drawRectangle({ x, y, width: 4 + (i % 7), height: 2 + (i % 5), color: rgb(0.6, 0.6, 0.6), opacity: 0.6 });
  }
}

async function fillableDnd() {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const page = pdf.addPage(A4);
  const form = pdf.getForm();
  page.drawRectangle({ x: 0, y: 0, width: A4[0], height: A4[1], color: rgb(0.98, 0.96, 0.9) });
  page.drawText("FICHA DE PERSONAGEM – MODELO DE DEMONSTRAÇÃO (preenchível)", { x: 30, y: 810, size: 11, font: bold, color: rgb(0.2, 0.25, 0.2) });
  const label = (t: string, x: number, y: number) => page.drawText(t, { x, y, size: 6.5, font, color: rgb(0.3, 0.3, 0.3) });
  const tf = (name: string, x: number, y: number, w: number, h: number, multi = false) => {
    const f = form.createTextField(name);
    if (multi) f.enableMultiline();
    f.addToPage(page, { x, y, width: w, height: h, borderColor: rgb(0.4, 0.35, 0.25), borderWidth: 0.6, backgroundColor: rgb(1, 1, 1) });
  };
  const cb = (name: string, x: number, y: number) => {
    const f = form.createCheckBox(name);
    f.addToPage(page, { x, y, width: 8, height: 8, borderColor: rgb(0.3, 0.3, 0.3), borderWidth: 0.6 });
  };
  label("Nome do personagem", 30, 792); tf("CharacterName", 30, 770, 220, 20);
  label("Classe e nível", 260, 792); tf("ClassLevel", 260, 770, 130, 20);
  label("Raça/Espécie", 400, 792); tf("Race", 400, 770, 80, 20);
  label("Antecedente", 490, 792); tf("Background", 490, 770, 80, 20);
  const abs = [["STR", "FOR"], ["DEX", "DES"], ["CON", "CON"], ["INT", "INT"], ["WIS", "SAB"], ["CHA", "CAR"]];
  abs.forEach(([en, pt], i) => {
    const y = 700 - i * 62;
    label(pt, 40, y + 46);
    tf(en, 32, y + 18, 50, 24);
    tf(`${en}mod`, 40, y, 34, 16);
  });
  const skills: [string, string][] = [
    ["Acrobatics", "Acrobacia"], ["Animal", "Adestrar Animais"], ["Arcana", "Arcanismo"], ["Athletics", "Atletismo"], ["Performance", "Atuação"],
    ["Deception", "Enganação"], ["Stealth", "Furtividade"], ["History", "História"], ["Intimidation", "Intimidação"], ["Insight", "Intuição"],
    ["Investigation", "Investigação"], ["Medicine", "Medicina"], ["Nature", "Natureza"], ["Perception", "Percepção"], ["Persuasion", "Persuasão"],
    ["SleightofHand", "Prestidigitação"], ["Religion", "Religião"], ["Survival", "Sobrevivência"],
  ];
  label("PERÍCIAS", 100, 738);
  skills.forEach(([en, pt], i) => {
    const y = 722 - i * 18;
    cb(`${en}Prof`, 100, y + 2);
    tf(en, 112, y, 28, 13);
    label(pt, 145, y + 4);
  });
  const st: [string, string, number][] = [["AC", "CA", 260], ["Initiative", "Iniciativa", 320], ["Speed", "Deslocamento", 380], ["ProfBonus", "Proficiência", 470]];
  for (const [n, l, x] of st) { label(l, x, 748); tf(n, x, 712, n === "Speed" ? 84 : 52, 32); }
  label("PV máximos", 260, 700); tf("HPMax", 260, 664, 90, 32);
  label("Dados de vida", 360, 700); tf("HDTotal", 360, 664, 80, 32);
  label("Percepção passiva", 450, 700); tf("Passive", 450, 664, 60, 32);
  label("Ataques (nome / bônus / dano)", 260, 652);
  for (let i = 1; i <= 3; i++) {
    tf(`Wpn Name ${i}`, 260, 652 - i * 20, 110, 16);
    tf(`Wpn${i} AtkBonus`, 372, 652 - i * 20, 40, 16);
    tf(`Wpn${i} Damage`, 414, 652 - i * 20, 150, 16);
  }
  label("Características e habilidades", 260, 572); tf("Features and Traits", 260, 300, 305, 268, true);
  label("Equipamento", 30, 300); tf("Equipment", 30, 120, 220, 176, true);
  label("História", 260, 290); tf("Backstory", 260, 120, 305, 166, true);
  page.drawText("Arte e divisões deste modelo de demonstração devem ser preservadas na exportação.", { x: 30, y: 100, size: 7, font, color: rgb(0.5, 0.1, 0.1) });
  writeFileSync(path.join(OUT, "ficha-dnd-personagem-PREENCHIVEL-DEMO.pdf"), await pdf.save());
  console.log("gerado ficha preenchível D&D");
}

async function staticOp() {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const page = pdf.addPage(A4);
  page.drawRectangle({ x: 0, y: 0, width: A4[0], height: A4[1], color: rgb(0.92, 0.91, 0.88) });
  page.drawText("DOSSIÊ DE AGENTE – MODELO ESTÁTICO DE DEMONSTRAÇÃO", { x: 30, y: 805, size: 12, font: bold, color: rgb(0.45, 0.06, 0.06) });
  const boxes: [string, number, number, number, number][] = [
    ["NOME", 30, 60, 300, 28], ["CLASSE", 340, 60, 110, 28], ["NEX", 460, 60, 100, 28],
    ["AGI", 30, 110, 90, 40], ["FOR", 130, 110, 90, 40], ["INT", 230, 110, 90, 40], ["PRE", 330, 110, 90, 40], ["VIG", 430, 110, 90, 40],
    ["PV", 30, 170, 120, 40], ["PE", 160, 170, 120, 40], ["SANIDADE", 290, 170, 120, 40], ["DEFESA", 420, 170, 120, 40],
    ["PERÍCIAS TREINADAS", 30, 230, 530, 120], ["HABILIDADES E PODERES", 30, 370, 530, 300], ["INVENTÁRIO", 30, 690, 530, 110],
  ];
  for (const [l, x, top, w, h] of boxes) {
    page.drawRectangle({ x, y: 841.89 - top - h, width: w, height: h, borderColor: rgb(0.2, 0.2, 0.2), borderWidth: 0.8 });
    page.drawText(l, { x: x + 3, y: 841.89 - top + 2, size: 6.5, font: bold, color: rgb(0.45, 0.06, 0.06) });
  }
  writeFileSync(path.join(OUT, "ficha-op-agente-ESTATICA-DEMO.pdf"), await pdf.save());
  console.log("gerado ficha estática OP");
}

async function main() {
  await fillableDnd();
  await staticOp();
  await book("livro-dnd-basico-DEMO.pdf", "Manual Básico de Demonstração (D&D 2024)", [
    { title: "Golias", body: "Golias são pessoas altas descendentes de gigantes. Neste livro de demonstração, um golias tem deslocamento de 10,5 metros e escolhe uma ancestralidade gigante, como Pedra ou Tempestade. A Forma Grande fica disponível a partir do 5º nível.\nRegra de demonstração: a ancestralidade gigante pode ser usada um número de vezes igual ao bônus de proficiência por descanso longo." },
    { title: "Bárbaro", body: "O bárbaro usa d12 como dado de vida. No 1º nível, os pontos de vida são 12 mais o modificador de Constituição. Em cada nível seguinte, o jogador soma 7 ou o resultado rolado de 1d12, mais o modificador de Constituição.\nFúria: durante a fúria, o bárbaro recebe bônus de dano em ataques que usam Força e resistência a dano físico." },
    { title: "Pontos de Vida", body: "Pontos de vida máximos dependem da classe, do nível e da Constituição. A mesa decide se usa a média fixa ou a vida rolada. Quando a vida é rolada, o resultado deve ser anotado e não é rolado novamente." },
    { title: "Guerreiro e Estilos de Luta", body: "Guerreiros escolhem um estilo de luta. Duelismo concede bônus de dano com uma arma em uma das mãos. Combate com Duas Armas permite somar o modificador ao segundo ataque. Carregar várias espadas não concede ataques extras por si só." },
    { title: "Espadas", body: "Espada longa: dano cortante 1d8, versátil 1d10. Espada curta: dano perfurante 1d6, acuidade e leve. Uma espada presa à boca é apenas um detalhe visual sem efeito mecânico neste manual." },
  ], 8);
  await book("livro-dnd-suplemento-DEMO.pdf", "Suplemento de Demonstração: Regras Alternativas", [
    { title: "Pontos de Vida Heroicos", body: "Regra alternativa de demonstração: personagens recebem o valor máximo do dado de vida em todos os níveis. Esta regra conflita com a regra de pontos de vida do Manual Básico; a mesa deve escolher qual adota." },
    { title: "Espadachins de Três Lâminas", body: "Regra opcional de demonstração para a mesa: um espadachim que luta com três lâminas pode, uma vez por descanso curto, fazer um ataque adicional. Esta é uma regra opcional e só vale se a mesa aprovar." },
  ], 120, async (pdf) => {
    await imagePageFromText(pdf, "Fúria Ancestral (página escaneada)", "Esta página foi escaneada como imagem para testar o reconhecimento de texto. Fúria ancestral: o bárbaro golias pode somar o bônus de proficiência ao dano uma vez por fúria.", "122");
    await illegiblePage(pdf);
  });
  await book("livro-op-basico-DEMO.pdf", "Livro de Demonstração: Ordem Paranormal", [
    { title: "Combatente", body: "Combatentes são agentes treinados para o confronto direto. Neste material de demonstração, o combatente tem mais vida que as outras classes e escolhe entre Luta ou Pontaria." },
    { title: "Criaturas de Sangue", body: "Criaturas de Sangue são movidas por emoções intensas. Presença perturbadora: agentes que veem a criatura fazem um teste de Vontade e sofrem dano mental se falharem. Um enigma de medo pode revelar sua fraqueza." },
    { title: "Pontos de Esforço", body: "Pontos de esforço são gastos para usar habilidades e rituais. O gasto reduz o valor atual, mas não altera o valor máximo." },
  ], 30);
}
main();
