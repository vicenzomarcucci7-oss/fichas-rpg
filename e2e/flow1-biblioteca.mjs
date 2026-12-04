// Fluxo 1: cadastrar ficha em branco + dois livros do mesmo sistema, salvar conjunto padrão,
// abrir duas fichas novas reaproveitando modelo e livros, desativar o suplemento em uma e conferir a outra.
import path from "node:path";
import { ASSETS, BASE, browser, check, register, shot, waitFor, fetchBytes, saveResults } from "./lib.mjs";
import { writeFileSync } from "node:fs";

const email = process.env.E2E_EMAIL ?? `e2e-${Date.now()}@teste.local`;
const { b, ctx } = await browser();
const page = await ctx.newPage();
console.log("Fluxo 1 – biblioteca, modelo e conjunto padrão");
await register(page, email);
writeFileSync("e2e/out/user.json", JSON.stringify({ email, password: "senha-e2e-123" }));

// 1a. modelo de ficha preenchível (D&D personagem)
await page.goto(`${BASE}/biblioteca`);
await page.getByLabel("PDF da ficha em branco").setInputFiles(path.join(ASSETS, "ficha-dnd-personagem-PREENCHIVEL-DEMO.pdf"));
await page.getByLabel("Nome", { exact: true }).fill("Ficha D&D preenchível (DEMO)");
await page.getByLabel("Tipo de ficha").selectOption("dnd_pc");
await page.getByLabel("Versão (se souber)").selectOption("dnd-5e-2024");
await page.getByRole("button", { name: "Cadastrar modelo" }).click();
await page.waitForURL(/\/modelos\//);
const tplUrl = page.url();
await page.getByText(/PDF preenchível \(\d+ campos detectados\)/).waitFor();
const unm = await page.getByText(/Campos sem mapeamento \((\d+)\)/).textContent();
check(true, "Modelo preenchível detectado", unm ?? "");
// validação por exportação de amostra (abre o PDF em outra aba)
const [popup] = await Promise.all([page.waitForEvent("popup"), page.getByRole("button", { name: /Validar: exportar ficha de amostra/ }).click()]);
await popup.close();
await page.getByTestId("test-result").waitFor();
const testTxt = await page.getByTestId("test-result").textContent();
check(!testTxt.includes("✘"), "Validação do modelo (nome, atributos, perícias, vida, textos longos)", testTxt.replace(/\s+/g, " ").slice(0, 160));
const sample = await fetchBytes(ctx, tplUrl.replace(BASE, "").replace("/modelos/", "/api/templates/") + "/test?format=pdf");
writeFileSync("e2e/out/amostra-modelo-dnd.pdf", sample.body);
await shot(page, "01-modelo-mapeado");

// 1b. dois livros do mesmo sistema
async function uploadBook(file, title, cat) {
  await page.goto(`${BASE}/biblioteca`);
  await page.getByLabel("Arquivo PDF").setInputFiles(path.join(ASSETS, file));
  await page.getByLabel("Título").fill(title);
  await page.getByLabel("Sistema", { exact: true }).selectOption("dnd");
  await page.getByLabel("Versão das regras").selectOption("dnd-5e-2024");
  await page.getByLabel("Categoria").selectOption(cat);
  await page.getByLabel(/Declaro que tenho autorização/).check();
  await page.getByRole("button", { name: "Enviar livro" }).click();
  await page.getByText(/Livro enviado/).waitFor();
}
await uploadBook("livro-dnd-basico-DEMO.pdf", "Manual Básico DEMO", "basico");
await uploadBook("livro-dnd-suplemento-DEMO.pdf", "Suplemento DEMO", "suplemento");
const ready = await waitFor(async () => {
  await page.reload();
  const items = await page.getByTestId("book-item").allTextContents();
  return items.length === 2 && items.every((t) => /Pronto/.test(t)) ? items : null;
}, { timeout: 120000, interval: 2000 });
check(!!ready, "Dois livros indexados em segundo plano", ready ? ready.map((t) => t.replace(/\s+/g, " ").slice(0, 120)).join(" | ") : "tempo esgotado");
await page.getByText(/página\(s\) com falha/).first().click().catch(() => {});
await shot(page, "02-livros-indexados");

// 1c. conjunto padrão da mesa
await page.getByRole("button", { name: "Novo conjunto" }).click();
await page.getByLabel("Nome da mesa").fill("Mesa de quinta (DEMO)");
await page.getByLabel("Personagem de D&D").selectOption({ label: "Ficha D&D preenchível (DEMO) (rev. 1)" });
await page.getByRole("region", { name: "Editar conjunto da mesa" }).getByLabel(/Manual Básico DEMO/).check();
await page.getByRole("region", { name: "Editar conjunto da mesa" }).getByLabel(/Suplemento DEMO/).check();
await page.getByRole("button", { name: "Salvar conjunto" }).click();
await page.getByText("Conjunto da mesa salvo.").waitFor();
await shot(page, "03-conjunto-padrao");

// 1d. duas fichas novas, sem reenviar nada
async function newSheet(name) {
  await page.goto(`${BASE}/criar`);
  await page.getByRole("radio", { name: /Dungeons & Dragons/ }).click();
  await page.getByRole("radio", { name: /Personagem de D&D/ }).click();
  await page.getByRole("radio", { name: /Montar passo a passo/ }).click();
  await page.getByLabel("Nome", { exact: true }).fill(name);
  const summary = await page.getByTestId("summary").textContent();
  await page.getByRole("button", { name: "Criar e começar" }).click();
  await page.waitForURL(/\/fichas\/[^/]+$/);
  return { url: page.url(), summary };
}
const A = await newSheet("Ficha A");
check(/Manual Básico DEMO/.test(A.summary) && /Suplemento DEMO/.test(A.summary) && /Ficha D&D preenchível/.test(A.summary), "Ficha A recebe modelo e livros do conjunto automaticamente", A.summary.replace(/\s+/g, " ").slice(0, 200));
const B = await newSheet("Ficha B");
check(/Suplemento DEMO/.test(B.summary), "Ficha B também recebe o conjunto sem novo upload");

// 1e. desativar o suplemento só na ficha B
await page.goto(B.url);
await page.getByRole("button", { name: /Fontes e modelo/ }).click();
await page.getByLabel(/Suplemento DEMO/).uncheck();
await page.getByText(/Fontes desta ficha atualizadas/).waitFor();
await shot(page, "04-ficha-b-sem-suplemento");
const bApi = JSON.parse((await fetchBytes(ctx, B.url.replace(BASE, "").replace("/fichas/", "/api/sheets/"))).body.toString());
const aApi = JSON.parse((await fetchBytes(ctx, A.url.replace(BASE, "").replace("/fichas/", "/api/sheets/"))).body.toString());
check(bApi.sources.books.length === 1, "Ficha B ficou só com o Manual Básico", bApi.sources.books.map((x) => x.title).join(", "));
check(aApi.sources.books.length === 2, "Ficha A manteve os dois livros", aApi.sources.books.map((x) => x.title).join(", "));
await page.goto(A.url);
await page.getByRole("button", { name: /Fontes e modelo/ }).click();
check(await page.getByLabel(/Suplemento DEMO/).isChecked(), "Interface da Ficha A mostra o suplemento ainda habilitado");
check(aApi.sources.template?.name === "Ficha D&D preenchível (DEMO)", "Ficha registra o modelo e a revisão usados", `${aApi.sources.template?.name} rev. ${aApi.sources.template?.revision}`);

saveResults("flow1.json");
await b.close();
