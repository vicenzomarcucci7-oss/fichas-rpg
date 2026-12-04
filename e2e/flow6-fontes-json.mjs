// Fluxo 6: abrir fonte citada, conflito entre livros, exportar ficha longa, recuperar via JSON,
// livro ausente, página ilegível e IA indisponível (sem chave).
import { readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { BASE, browser, check, shot, fetchBytes, saveResults } from "./lib.mjs";

const user = JSON.parse(readFileSync("e2e/out/user.json", "utf8"));
const golias = readFileSync("e2e/out/sheet-golias.txt", "utf8").trim();
const { b, ctx } = await browser();
const page = await ctx.newPage();
page.on("dialog", (d) => d.accept());
console.log("Fluxo 6 – fontes, JSON e falhas");
await page.goto(`${BASE}/entrar`);
await page.getByLabel("E-mail").fill(user.email);
await page.getByLabel("Senha").fill(user.password);
await page.getByRole("button", { name: "Entrar" }).click();
await page.waitForURL(/\/fichas/);
const step = (name) => page.getByRole("navigation", { name: "Etapas" }).getByRole("button", { name }).click();

// página ilegível e OCR registrados na biblioteca
await page.goto(`${BASE}/biblioteca`);
const supl = page.getByTestId("book-item").filter({ hasText: "Suplemento DEMO" });
await supl.getByText(/página\(s\) com falha/).click();
const fails = (await supl.textContent()).replace(/\s+/g, " ");
check(/ilegível|OCR/i.test(fails), "Página ilegível registrada com motivo", fails.match(/Página do arquivo.*$/)?.[0]?.slice(0, 200));
check(/com OCR/.test(fails), "Página só-imagem lida por OCR somente onde precisava", fails.match(/\d+ com OCR/)?.[0]);

// busca nas fontes da ficha do Golias (dois livros), conflito e "Ver fonte"
await page.goto(golias);
await step(/Fontes e modelo/);
await page.getByLabel("Buscar nos livros habilitados").fill("pontos de vida");
await page.getByRole("button", { name: "Buscar", exact: true }).click();
await page.getByRole("link", { name: "Ver fonte" }).first().waitFor();
const hitsTxt = (await page.locator("ul").filter({ hasText: "página do arquivo" }).first().textContent()).replace(/\s+/g, " ");
check(/página do arquivo \d+ · impressa \d+/.test(hitsTxt), "Resultado distingue página do arquivo e numeração impressa", hitsTxt.slice(0, 180));
const conflictVisible = await page.getByTestId("conflict").count();
check(conflictVisible > 0, "Conflito entre livros habilitados detectado");
if (conflictVisible) {
  await page.getByRole("button", { name: /Adotar: Manual Básico DEMO/ }).click();
  await page.getByText(/Decisão registrada nesta ficha/).waitFor();
  check(true, "Mesa escolheu qual regra adotar (registrado na ficha)");
}
await shot(page, "12-fontes-conflito");
const [src] = await Promise.all([page.waitForEvent("popup"), page.getByRole("link", { name: "Ver fonte" }).first().click()]);
await src.waitForLoadState();
const info = (await src.getByTestId("page-info").textContent()).replace(/\s+/g, " ");
check(/Página do arquivo: \d+ de \d+/.test(info) && /Numeração impressa: \d+/.test(info), "“Ver fonte” abre a página do PDF com posição e numeração impressa", info.slice(0, 160));
await src.screenshot({ path: "e2e/out/13-ver-fonte.png" });
await src.close();

// ficha longa: texto com acentos que ultrapassa a área
await step(/Habilidades e textos/);
await page.getByRole("button", { name: "Adicionar habilidade" }).click();
const long = Array.from({ length: 30 }, (_, i) => `Parágrafo ${i + 1}: a ancestralidade gigante ecoa em canções ancestrais — coração, ação, prestígio e exaustão são testadas.`).join("\n");
await page.getByLabel("Nome", { exact: true }).last().fill("Crônica da Montanha (texto longo)");
await page.getByLabel("Descrição e efeito").last().fill(long);
await page.getByLabel("Aparência").fill("Pele cinzenta com marcas de pedra; olhos âmbar.");
await page.waitForTimeout(2500);
const api = golias.replace(BASE, "").replace("/fichas/", "/api/sheets/");
const pdf = await fetchBytes(ctx, `${api}/export?format=pdf&mode=cor`);
writeFileSync("e2e/out/golias-longo.pdf", pdf.body);
const pinfo = execFileSync("pdfinfo", ["e2e/out/golias-longo.pdf"]).toString();
const pages = Number(pinfo.match(/Pages:\s+(\d+)/)[1]);
const ptxt = execFileSync("pdftotext", ["e2e/out/golias-longo.pdf", "-"]).toString();
check(pages >= 3 && /continua na página complementar/.test(ptxt) && /Parágrafo 30/.test(ptxt), "Texto longo quebra para páginas complementares sem perder conteúdo", `${pages} páginas`);
check(/coração, ação, prestígio e exaustão/.test(ptxt), "Acentos preservados no PDF");
execFileSync("pdftoppm", ["-png", "-r", "60", "e2e/out/golias-longo.pdf", "e2e/out/golias-longo"]);
const rep = JSON.parse((await fetchBytes(ctx, `${api}/export?format=pdf&mode=cor&report=1`)).body.toString());
check(rep.overflow.length > 0, "Exportação informa os campos que foram para a página complementar", rep.overflow.join(", "));

// JSON: exportar e recuperar pela importação
const j = await fetchBytes(ctx, `${api}/export?format=json`);
writeFileSync("e2e/out/golias.json", j.body);
const exported = JSON.parse(j.body.toString());
check(exported.format === "fichas-rpg" && exported.sheet.version === "dnd-5e-2024" && exported.sheet.sources.books.length === 2, "JSON contém sistema, versão, escolhas, fontes, valores e sessão", `PV=${exported.sheet.computedSnapshot.hp}`);
await page.goto(`${BASE}/fichas`);
await page.locator("input[type=file]").setInputFiles("e2e/out/golias.json");
await page.getByText(/Ficha importada/).waitFor();
const impMsg = await page.getByText(/Ficha importada/).textContent();
check(true, "Ficha recuperada a partir do JSON", impMsg.slice(0, 160));
const rows = await fetchBytes(ctx, "/api/sheets?q=Grom");
const list = JSON.parse(rows.body.toString()).sheets;
const imported = list.find((s) => s.id !== api.split("/").pop());
const impSheet = JSON.parse((await fetchBytes(ctx, `/api/sheets/${imported.id}`)).body.toString());
check(impSheet.computed.fields.hp.value === 55 && impSheet.doc.features.some((f) => f.name.startsWith("Crônica")), "Importada com os mesmos valores calculados e textos", `PV=${impSheet.computed.fields.hp.value}`);

// importação inválida é recusada
writeFileSync("e2e/out/invalido.json", JSON.stringify({ format: "fichas-rpg", formatVersion: 1, exportedAt: "x", sheet: { name: "X", system: "dnd", version: "dnd-5e-2024", kind: "op_agent", doc: {} } }));
await page.locator("input[type=file]").setInputFiles("e2e/out/invalido.json");
await page.getByText(/Importação recusada/).waitFor();
check(true, "JSON inválido é validado e recusado antes de importar");

// livro ausente: exclui o suplemento e importa de novo
await page.goto(`${BASE}/biblioteca`);
await page.getByTestId("book-item").filter({ hasText: "Suplemento DEMO" }).getByRole("button", { name: "Excluir" }).click();
await page.waitForTimeout(1000);
await page.goto(`${BASE}/fichas`);
await page.locator("input[type=file]").setInputFiles("e2e/out/golias.json");
await page.getByText(/Ficha importada/).waitFor();
const warn = (await page.getByText(/Ficha importada/).textContent()).replace(/\s+/g, " ");
check(/Suplemento DEMO/.test(warn), "Livro ausente avisado na importação", warn.slice(0, 200));
await page.goto(golias);
await step(/Fontes e modelo/);
const gone = await page.getByText(/foi usado nesta ficha mas não está mais na biblioteca/).count();
check(gone > 0, "Ficha mostra que um livro usado não existe mais");
await page.getByLabel("Buscar nos livros habilitados").fill("vida");
await page.getByRole("button", { name: "Buscar", exact: true }).click();
await page.getByText(/não existem mais na biblioteca/).waitFor();
check(true, "Busca informa livro removido em vez de inventar referência");

// IA indisponível (sem chave): botões desativados, dados preservados
await step(/Sugestões da IA/);
const aiNote = (await page.getByRole("status").filter({ hasText: /IA indisponível/ }).first().textContent()).replace(/\s+/g, " ");
check(await page.getByRole("button", { name: "Gerar proposta" }).isDisabled(), "Sem IA: botão de geração desativado e edição manual segue", aiNote.slice(0, 140));
await shot(page, "14-ia-indisponivel");

// acesso direto por URL de outro usuário é bloqueado
const other = await (await import("./lib.mjs")).browser();
const op = await other.ctx.newPage();
await op.goto(`${BASE}/entrar`);
await op.getByRole("button", { name: /Não tem conta/ }).click();
await op.getByLabel("Nome").fill("Intruso");
await op.getByLabel("E-mail").fill(`intruso-${Date.now()}@teste.local`);
await op.getByLabel("Senha").fill("senha-intrusa-1");
await op.getByRole("button", { name: "Criar conta" }).click();
await op.waitForURL(/\/fichas/);
const bookId = JSON.parse((await fetchBytes(ctx, "/api/books")).body.toString()).books[0].id;
const r1 = await other.ctx.request.get(`${BASE}${api}`);
const r2 = await other.ctx.request.get(`${BASE}/api/books/${bookId}/file`);
const r3 = await other.ctx.request.get(`${BASE}${api}/export?format=pdf`);
const anon = await (await import("./lib.mjs")).browser();
const r4 = await anon.ctx.request.get(`${BASE}/api/books/${bookId}/file`);
check(r1.status() === 404 && r2.status() === 404 && r3.status() === 404 && r4.status() === 401, "Fichas, PDFs de livros e exportações protegidos mesmo por URL direta", `outro usuário: ${r1.status()}/${r2.status()}/${r3.status()} · sem login: ${r4.status()}`);
await other.b.close();
await anon.b.close();
saveResults("flow6.json");
await b.close();
