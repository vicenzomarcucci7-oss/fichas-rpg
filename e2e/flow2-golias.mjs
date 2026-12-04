// Fluxo 2: sem chave de IA, montar um bárbaro Golias (regras de 2024), conferir PV, mudar CON,
// exportar no modelo de personagem e verificar posições do PDF (renderizado em PNG).
import { readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { BASE, browser, check, shot, fetchBytes, saveResults } from "./lib.mjs";

const user = JSON.parse(readFileSync("e2e/out/user.json", "utf8"));
const { b, ctx } = await browser();
const page = await ctx.newPage();
console.log("Fluxo 2 – bárbaro Golias sem IA");
await page.goto(`${BASE}/entrar`);
await page.getByLabel("E-mail").fill(user.email);
await page.getByLabel("Senha").fill(user.password);
await page.getByRole("button", { name: "Entrar" }).click();
await page.waitForURL(/\/fichas/);

// status da IA sem chave
const ai = JSON.parse((await fetchBytes(ctx, "/api/ai/status")).body.toString());
check(!ai.available, "Sem chave: IA indisponível e construtor manual liberado", ai.reason);

await page.goto(`${BASE}/criar`);
await page.getByRole("radio", { name: /Dungeons & Dragons/ }).click();
await page.getByRole("radio", { name: /Personagem de D&D/ }).click();
await page.getByRole("radio", { name: /Montar passo a passo/ }).click();
await page.getByLabel("Nome", { exact: true }).fill("Grom Pedra-Viva");
await page.getByLabel("Nível").fill("5");
await page.getByRole("button", { name: "Criar e começar" }).click();
await page.waitForURL(/\/fichas\/[^/]+$/);
const sheetUrl = page.url();
const sheetApi = sheetUrl.replace(BASE, "").replace("/fichas/", "/api/sheets/");

const step = (name) => page.getByRole("navigation", { name: "Etapas" }).getByRole("button", { name }).click();
await step(/Espécie e antecedente/);
await page.getByRole("combobox", { name: "Espécie", exact: true }).selectOption("golias");
await page.getByLabel("Ancestralidade Gigante").selectOption({ label: "Pedra (Resistência da Pedra)" });
await page.getByRole("combobox", { name: "Antecedente", exact: true }).selectOption("soldado");
await step(/Classe/);
await page.getByRole("combobox", { name: "Classe", exact: true }).selectOption("barbaro");
await page.getByRole("combobox", { name: "Subclasse" }).selectOption("Caminho do Berserker (SRD)");
await step(/Atributos/);
await page.getByLabel("Método").selectOption("padrao");
// padrão: FOR15 DES14 CON13 INT12 SAB10 CAR8 → troca DES/CON depois
const bg = page.locator("section", { hasText: "Aumentos do antecedente" });
await bg.getByLabel("FOR", { exact: true }).fill("2");
await bg.getByLabel("CON", { exact: true }).fill("1");
const asi = page.locator("section", { hasText: "Aumentos de atributo por nível" });
await asi.getByLabel("FOR", { exact: true }).fill("1");
await asi.getByLabel("CON", { exact: true }).fill("1");
await step(/Perícias/);
await page.getByLabel("Percepção").first().check();
await page.getByLabel("Sobrevivência").first().check();
await step(/Equipamento e ataques/);
await page.getByLabel(/Machado grande/).check();
await page.waitForTimeout(2500); // salvamento automático

const hp1 = (await page.getByTestId("stat-hp").textContent()).replace(/\s+/g, " ");
const pending1 = await page.getByTestId("pending").count();
// FOR 15+2+1=18; CON 13+1+1=15 (+2); PV = 12 + 4×7 + 5×2 = 50
check(/50/.test(hp1), "PV calculados: 12 + 4×(7) + 5×CON(+2) = 50", hp1);
check(pending1 === 0, "Nenhuma decisão pendente após escolhas", pending1 ? await page.getByTestId("pending").textContent() : "");
await page.getByTestId("stat-hp").getByRole("button", { name: "Como foi calculado?" }).click();
const dlg = page.getByRole("dialog");
const explain = (await dlg.textContent()).replace(/\s+/g, " ");
check(/Bárbaro|d12|Dado de vida/i.test(explain) && /Constituição|CON/.test(explain), "“Como foi calculado?” mostra partes e origens do PV", explain.slice(0, 220));
await shot(page, "05-golias-como-calculado");
await dlg.getByRole("button", { name: "Fechar" }).click();

// muda CON (troca DES 14 ↔ CON 13): CON 14+1+1 = 16 (+3) → PV 55
await step(/Atributos/);
await page.getByLabel("Destreza (DES) base").fill("13");
await page.getByLabel("Constituição (CON) base").fill("14");
await page.waitForTimeout(300);
const hp2 = (await page.getByTestId("stat-hp").textContent()).replace(/\s+/g, " ");
check(/55/.test(hp2), "Mudar CON atualiza o PV na hora (55)", hp2);
const ac = (await page.getByTestId("stat-ac").textContent()).replace(/\s+/g, " ");
check(/Armadura\s*14/.test(ac), "CA sem armadura do bárbaro: 10 + DES(+1) + CON(+3) = 14", ac);
await page.waitForTimeout(2500);
await shot(page, "06-golias-pv-atualizado");
const saved = JSON.parse((await fetchBytes(ctx, sheetApi)).body.toString());
check(saved.computed.fields.hp.value === 55, "Valor salvo no servidor igual ao da prévia", `servidor: ${saved.computed.fields.hp.value}`);

// exportação no modelo preenchível
await step(/Revisão e exportação/);
const [popup] = await Promise.all([page.waitForEvent("popup"), page.getByRole("button", { name: /PDF no modelo da ficha/ }).click()]);
await popup.close();
const pdf = await fetchBytes(ctx, `${sheetApi}/export?format=pdf&mode=cor`);
check(pdf.status === 200 && pdf.headers["content-type"] === "application/pdf", "PDF exportado com o modelo da ficha", decodeURIComponent(pdf.headers["x-template"] ?? ""));
writeFileSync("e2e/out/golias-modelo.pdf", pdf.body);
execFileSync("pdftoppm", ["-png", "-r", "70", "e2e/out/golias-modelo.pdf", "e2e/out/golias-modelo"]);
const txt = execFileSync("pdftotext", ["-layout", "e2e/out/golias-modelo.pdf", "-"]).toString();
check(/Grom Pedra-Viva/.test(txt) && /Golias/.test(txt) && /\b55\b/.test(txt), "PDF contém nome, espécie e PV 55", "");
const eco = await fetchBytes(ctx, `${sheetApi}/export?format=pdf&mode=eco`);
writeFileSync("e2e/out/golias-economica.pdf", eco.body);
execFileSync("pdftoppm", ["-png", "-r", "60", "-f", "1", "-l", "1", "e2e/out/golias-economica.pdf", "e2e/out/golias-economica"]);
check(eco.status === 200, "Versão econômica (P&B) exportada");
writeFileSync("e2e/out/sheet-golias.txt", sheetUrl);
saveResults("flow2.json");
await b.close();
