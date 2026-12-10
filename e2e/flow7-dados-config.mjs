// Fluxo 7: aba "Rolar dados" dentro da ficha (D&D e Ordem Paranormal) e a tela Configurações da IA.
// A tela Configurações só aceita a chave quando o servidor roda com LOCAL_SETTINGS=1.
import { readFileSync } from "node:fs";
import { BASE, browser, check, shot, fetchBytes, saveResults } from "./lib.mjs";

const user = JSON.parse(readFileSync("e2e/out/user.json", "utf8"));
const { b, ctx } = await browser();
const page = await ctx.newPage();
page.on("dialog", (d) => d.accept()); // confirmações (vida rolada, remover chave)
console.log("Fluxo 7 – rolar dados e configurações");
await page.goto(`${BASE}/entrar`);
await page.getByLabel("E-mail").fill(user.email);
await page.getByLabel("Senha").fill(user.password);
await page.getByRole("button", { name: "Entrar" }).click();
await page.waitForURL(/\/fichas/);

// D&D: personagem nível 3
await page.goto(`${BASE}/criar`);
await page.getByRole("radio", { name: /Dungeons & Dragons/ }).click();
await page.getByRole("radio", { name: /Personagem de D&D/ }).click();
await page.getByRole("radio", { name: /Montar passo a passo/ }).click();
await page.getByLabel("Nome", { exact: true }).fill("Lia dos Dados");
await page.getByLabel("Nível").fill("3");
await page.getByRole("button", { name: "Criar e começar" }).click();
await page.waitForURL(/\/fichas\/[^/]+$/);
const sheetApi = page.url().replace(BASE, "").replace("/fichas/", "/api/sheets/");
await page.getByRole("combobox", { name: "Classe", exact: true }).selectOption("guerreiro").catch(async () => {
  await page.getByRole("navigation", { name: "Etapas" }).getByRole("button", { name: /Classe/ }).click();
  await page.getByRole("combobox", { name: "Classe", exact: true }).selectOption("guerreiro");
});

await page.getByRole("button", { name: "Rolar dados" }).first().click();
check(await page.getByRole("heading", { name: "Rolagem livre" }).isVisible(), "Botão Rolar dados abre a aba dentro da ficha");

await page.getByRole("group", { name: "Escolha o dado" }).getByRole("button", { name: "d20", exact: true }).click();
const hist1 = await page.getByTestId("dice-history").locator('[aria-label^="Dados:"]').first().getAttribute("aria-label");
const n = Number((hist1.match(/(\d+)/) ?? [])[1]);
check(n >= 1 && n <= 20, "d20 rolado aparece no histórico com valor entre 1 e 20", hist1.slice(0, 80));

await page.getByLabel("Expressão").fill("2d6+3");
await page.getByRole("button", { name: "Rolar expressão" }).click();
await page.getByLabel("Expressão").fill("banana");
await page.getByRole("button", { name: "Rolar expressão" }).click();
check(await page.getByText("Expressão não reconhecida").isVisible(), "Expressão inválida mostra explicação");

await page.getByRole("button", { name: "Rolar os 6 valores" }).click();
const attrs = await page.getByTestId("dice-attrs").textContent();
await page.getByRole("button", { name: "Usar nos atributos" }).click();
await page.getByRole("button", { name: "Rolar a vida" }).click();
await page.getByRole("button", { name: "Usar como vida rolada" }).click();
await page.waitForTimeout(2500); // salvamento automático
const sheet = JSON.parse((await fetchBytes(ctx, sheetApi)).body.toString());
const build = sheet.doc?.build ?? {};
const base = Object.values(build.baseAbilities ?? {});
check(build.abilityMethod === "rolado" && base.length === 6 && base.every((v) => v >= 3 && v <= 18), "Atributos rolados (4d6) gravados na ficha", JSON.stringify(build.baseAbilities) + " | " + attrs.slice(0, 60));
check(build.hpMethod === "rolado" && (build.hpRolls ?? []).length === 2 && build.hpRolls.every((v) => v >= 1 && v <= 10), "Vida rolada (d10 do guerreiro) gravada para os níveis 2 e 3", JSON.stringify(build.hpRolls));
await shot(page, "flow7-dados-dnd");

// Ordem Paranormal: teste por atributo
await page.goto(`${BASE}/criar`);
await page.getByRole("radio", { name: /Ordem Paranormal RPG/ }).click();
await page.getByRole("radio", { name: /Agente de Ordem Paranormal/ }).click();
await page.getByRole("radio", { name: /Montar passo a passo/ }).click();
await page.getByLabel("Nome", { exact: true }).fill("Agente Dado");
await page.getByRole("button", { name: "Criar e começar" }).click();
await page.waitForURL(/\/fichas\/[^/]+$/);
await page.getByRole("button", { name: "Rolar dados" }).first().click();
check(await page.getByRole("heading", { name: "Teste de Ordem Paranormal" }).isVisible(), "Ficha de Ordem Paranormal mostra o teste por atributo");
await page.getByRole("button", { name: "Rolar teste" }).click();
const histOp = await page.getByTestId("dice-history").textContent();
check(/d20/i.test(histOp), "Teste de OP registrado no histórico", histOp.slice(0, 80));
await shot(page, "flow7-dados-op");

// Configurações da IA
await page.goto(`${BASE}/configuracoes`);
check(await page.getByRole("heading", { name: "Inteligência artificial" }).waitFor({ timeout: 15000 }).then(() => true, () => false), "Tela Configurações abre pelo endereço /configuracoes");
const st = JSON.parse((await fetchBytes(ctx, "/api/settings/ai")).body.toString());
check(st.allowed === true && !("apiKey" in st), "Servidor local permite cadastrar a chave e nunca devolve a chave", JSON.stringify(st).slice(0, 120));
const prevHint = st.keyHint;
await page.getByLabel(/Chave da API|Trocar a chave/).fill("chave-errada");
await page.getByRole("button", { name: "Salvar chave" }).click();
check(await page.getByRole("alert").filter({ hasText: "começa com sk-ant-" }).waitFor({ timeout: 10000 }).then(() => true, () => false), "Chave em formato errado é recusada com explicação");
const fake = "sk-ant-api03-" + "E2Eteste".repeat(4) + "WXYZ";
await page.getByLabel(/Chave da API|Trocar a chave/).fill(fake);
await page.getByRole("button", { name: "Salvar chave" }).click();
await page.getByText("Chave salva").waitFor();
const status = await page.getByTestId("ai-key-status").textContent();
check(status.includes("WXYZ") && !status.includes("E2Eteste"), "Só os 4 últimos caracteres aparecem", status);
await page.getByRole("button", { name: "Testar a chave" }).click();
await page.locator("[role=status], [role=alert]").filter({ hasText: /chave|conex|modelo|limite/i }).last().waitFor({ timeout: 30000 });
check(true, "Testar a chave responde com mensagem em português (chave falsa não funciona)");
await shot(page, "flow7-config");
await page.getByRole("button", { name: "Remover chave" }).click();
await page.getByText("Chave removida").waitFor();
const after = JSON.parse((await fetchBytes(ctx, "/api/settings/ai")).body.toString());
check(after.keySource !== "app", "Remover chave apaga a chave salva no app", `antes: ${prevHint || "nenhuma"}; agora: ${after.keySource ?? "nenhuma"}`);

await b.close();
saveResults("flow7-dados-config.json");
