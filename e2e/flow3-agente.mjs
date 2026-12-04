// Fluxo 3: montar manualmente um agente de Ordem Paranormal, registrar PE gasto na sessão,
// reabrir a ficha com o valor atual preservado e exportar no modelo (estático) de agente.
import path from "node:path";
import { readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { ASSETS, BASE, browser, check, shot, fetchBytes, saveResults, waitFor } from "./lib.mjs";

const user = JSON.parse(readFileSync("e2e/out/user.json", "utf8"));
const { b, ctx } = await browser();
const page = await ctx.newPage();
console.log("Fluxo 3 – agente de OP manual, sessão e modelo estático");
await page.goto(`${BASE}/entrar`);
await page.getByLabel("E-mail").fill(user.email);
await page.getByLabel("Senha").fill(user.password);
await page.getByRole("button", { name: "Entrar" }).click();
await page.waitForURL(/\/fichas/);

// modelo estático do agente: mapeamento por posição sem código
await page.goto(`${BASE}/biblioteca`);
await page.getByLabel("PDF da ficha em branco").setInputFiles(path.join(ASSETS, "ficha-op-agente-ESTATICA-DEMO.pdf"));
await page.getByLabel("Nome", { exact: true }).fill("Dossiê de agente (DEMO)");
await page.getByLabel("Tipo de ficha").selectOption("op_agent");
await page.getByRole("button", { name: "Cadastrar modelo" }).click();
await page.waitForURL(/\/modelos\//);
const tplId = page.url().split("/").pop();
await page.getByText(/PDF estático/).first().waitFor();
// confirma a versão (o modelo foi enviado sem versão: ambígua)
await page.getByLabel("Versão das regras desta ficha").selectOption("op-1");
await page.getByRole("button", { name: "Confirmar versão" }).click();
await page.getByText("Versão confirmada.").waitFor();
// desenha a área do nome arrastando sobre a página
await page.getByLabel("Campo da ficha").selectOption("name");
const area = page.locator("canvas[aria-label^='Página 1']").locator("..");
await page.waitForTimeout(1500);
const bb = await area.boundingBox();
const sc = bb.width / 595.28;
await page.mouse.move(bb.x + 32 * sc, bb.y + 64 * sc);
await page.mouse.down();
await page.mouse.move(bb.x + 200 * sc, bb.y + 80 * sc, { steps: 5 });
await page.mouse.move(bb.x + 328 * sc, bb.y + 86 * sc, { steps: 5 });
await page.mouse.up();
const nx = Number(await page.getByLabel("X", { exact: true }).inputValue());
check(nx > 20 && nx < 45, "Área desenhada com o mouse vira coordenadas", `x=${nx} y=${await page.getByLabel("Y", { exact: true }).inputValue()}`);
const boxes = {
  class: [340, 64, 110, 22], nex: [460, 64, 100, 22],
  "attr.agi": [30, 118, 90, 30], "attr.for": [130, 118, 90, 30], "attr.int": [230, 118, 90, 30], "attr.pre": [330, 118, 90, 30], "attr.vig": [430, 118, 90, 30],
  pv: [30, 178, 120, 30], pe: [160, 178, 120, 30], san: [290, 178, 120, 30], defesa: [420, 178, 120, 30],
  skillsList: [30, 233, 530, 115], features: [30, 373, 530, 295], equipment: [30, 693, 530, 105],
};
for (const [k, [x, y, w, h]] of Object.entries(boxes)) {
  await page.getByLabel("Campo da ficha").selectOption(k);
  await page.getByLabel("X", { exact: true }).fill(String(x));
  await page.getByLabel("Y", { exact: true }).fill(String(y));
  await page.getByLabel("Largura").fill(String(w));
  await page.getByLabel("Altura").fill(String(h));
  await page.getByLabel("Fonte").fill(k.startsWith("attr.") || ["pv", "pe", "san", "defesa"].includes(k) ? "16" : k === "features" || k === "skillsList" || k === "equipment" ? "8" : "11");
}
await page.getByRole("button", { name: "Salvar mapeamento" }).click();
await page.getByText(/Mapeamento salvo/).waitFor();
const [pop] = await Promise.all([page.waitForEvent("popup"), page.getByRole("button", { name: /Validar: exportar ficha de amostra/ }).click()]);
await pop.close();
await page.getByTestId("test-result").waitFor();
const tr = (await page.getByTestId("test-result").textContent()).replace(/\s+/g, " ");
check(!tr.includes("✘"), "Modelo estático validado com a amostra", tr.slice(0, 160));
await shot(page, "07-modelo-estatico-mapeado");

// livro de OP e conjunto padrão da mesa de OP
await page.goto(`${BASE}/biblioteca`);
await page.getByLabel("Arquivo PDF").setInputFiles(path.join(ASSETS, "livro-op-basico-DEMO.pdf"));
await page.getByLabel("Título").fill("Livro de Regras OP DEMO");
await page.getByLabel("Sistema", { exact: true }).selectOption("op");
await page.getByLabel("Categoria").selectOption("basico");
await page.getByLabel(/Declaro que tenho autorização/).check();
await page.getByRole("button", { name: "Enviar livro" }).click();
await page.getByText(/Livro enviado/).waitFor();
await page.getByRole("button", { name: "Novo conjunto" }).click();
await page.getByLabel("Nome da mesa").fill("Mesa OP (DEMO)");
await page.getByLabel("Sistema", { exact: true }).nth(1).selectOption("op");
await page.getByLabel("Agente de Ordem Paranormal").selectOption({ label: "Dossiê de agente (DEMO) (rev. 2)" });
await page.getByRole("region", { name: "Editar conjunto da mesa" }).getByLabel(/Livro de Regras OP DEMO/).check();
await page.getByRole("button", { name: "Salvar conjunto" }).click();
await page.getByText("Conjunto da mesa salvo.").waitFor();

// criação manual do agente
await page.goto(`${BASE}/criar`);
await page.getByRole("radio", { name: /Ordem Paranormal RPG/ }).click();
await page.getByRole("radio", { name: /Agente de Ordem Paranormal/ }).click();
await page.getByRole("radio", { name: /Montar passo a passo/ }).click();
await page.getByLabel("Nome", { exact: true }).fill("Agente Teresa Vidal");
await page.getByLabel("NEX").selectOption("35");
await page.getByRole("button", { name: "Criar e começar" }).click();
await page.waitForURL(/\/fichas\/[^/]+$/);
const sheetUrl = page.url();
const api = sheetUrl.replace(BASE, "").replace("/fichas/", "/api/sheets/");
const step = (name) => page.getByRole("navigation", { name: "Etapas" }).getByRole("button", { name }).click();
await step(/Origem/);
await page.getByRole("combobox", { name: "Origem", exact: true }).selectOption("militar");
await page.getByLabel("Efeito").fill("Para Bellum: texto do poder conforme o livro da mesa (DEMO).");
await page.getByLabel("Origem do texto").fill("Livro de Regras OP DEMO, p. 31");
await step(/Classe e trilha/);
await page.getByRole("combobox", { name: "Classe", exact: true }).selectOption("combatente");
await page.getByRole("combobox", { name: "Trilha" }).selectOption("Guerreiro");
await step(/Atributos/);
for (const [l, v] of [["Agilidade (AGI)", 2], ["Força (FOR)", 3], ["Intelecto (INT)", 1], ["Presença (PRE)", 1], ["Vigor (VIG)", 2]]) await page.getByLabel(l).fill(String(v));
await page.getByRole("combobox", { name: "NEX 20%" }).selectOption("for");
await step(/Perícias/);
await page.getByRole("combobox", { name: "Luta ou Pontaria" }).selectOption("luta");
await page.getByRole("combobox", { name: "Fortitude ou Reflexos" }).selectOption("fortitude");
const trained = page.getByRole("group", { name: /Perícias treinadas de Combatente/ });
await trained.getByLabel("Atletismo").check();
await trained.getByLabel("Percepção").check();
const vet = page.getByRole("group", { name: /Grau Veterano/ });
for (const s of ["Luta", "Fortitude", "Pontaria"]) await vet.getByLabel(s, { exact: true }).check();
await step(/Proteção e ataques/);
await page.getByLabel("Proteção", { exact: true }).selectOption("leve");
await page.getByRole("button", { name: "Adicionar ataque" }).click();
await page.getByLabel("Arma").fill("Katana");
await page.getByLabel("Dano").fill("1d10");
await page.getByLabel("Crítico").fill("19");
await page.getByLabel("Inventário").fill("Katana, colete leve, lanterna, kit de primeiros socorros, celular com anotações do caso “Ruínas de Água Rasa”.");
await page.waitForTimeout(2500);
const pend = await page.getByTestId("pending").count();
check(pend === 0, "Agente sem pendências", pend ? (await page.getByTestId("pending").textContent()).slice(0, 200) : "");
const pv = (await page.getByTestId("stat-pv").textContent()).replace(/\s+/g, " ");
const pe = (await page.getByTestId("stat-pe").textContent()).replace(/\s+/g, " ");
// Combatente NEX 35% (7 passos): PV 20+VIG2 + 6×(4+2) = 58; PE 2+PRE1 + 6×(2+1) = 21; Defesa 10+AGI2+5 = 17
check(/58/.test(pv) && /21/.test(pe), "PV 58 e PE 21 calculados (Combatente, NEX 35%)", `${pv} | ${pe}`);
check(/17/.test(await page.getByTestId("stat-defesa").textContent()), "Defesa 17 (10 + AGI 2 + proteção leve 5)");
await shot(page, "08-agente-editor");

// sessão: gastar 5 PE e receber 7 de dano
await page.getByRole("link", { name: "Modo de sessão" }).click();
await page.waitForURL(/sessao$/);
await page.getByLabel("Quantidade").fill("5");
await page.getByRole("button", { name: "Gastar PE" }).click();
await page.getByLabel("Quantidade").fill("7");
await page.getByRole("button", { name: "Dano", exact: true }).click();
await page.getByText("Estado da sessão salvo.").waitFor();
await page.waitForTimeout(800);
await page.reload();
const peBox = (await page.getByTestId("pe-box").textContent()).replace(/\s+/g, " ");
const hpBox = (await page.getByTestId("hp-box").textContent()).replace(/\s+/g, " ");
check(/16\s*\/\s*21/.test(peBox), "Ao reabrir, PE atual 16 de 21 preservado", peBox);
check(/51\s*\/\s*58/.test(hpBox), "PV atual 51 de 58 preservado; máximo inalterado", hpBox);
await shot(page, "09-agente-sessao");
const s = JSON.parse((await fetchBytes(ctx, api)).body.toString());
check(s.session.peCurrent === 16 && s.computed.fields.pe.value === 21, "Servidor guarda o estado da sessão separado dos máximos", `peCurrent=${s.session.peCurrent}, máximo=${s.computed.fields.pe.value}`);

// exportação no modelo estático de agente
const pdf = await fetchBytes(ctx, `${api}/export?format=pdf&mode=cor`);
writeFileSync("e2e/out/agente-modelo.pdf", pdf.body);
execFileSync("pdftoppm", ["-png", "-r", "70", "e2e/out/agente-modelo.pdf", "e2e/out/agente-modelo"]);
const txt = execFileSync("pdftotext", ["-layout", "e2e/out/agente-modelo.pdf", "-"]).toString();
check(decodeURIComponent(pdf.headers["x-template"] ?? "") === "Dossiê de agente (DEMO)" && /Teresa Vidal/.test(txt) && /58/.test(txt), "PDF exportado no modelo estático de agente", decodeURIComponent(pdf.headers["x-template"] ?? ""));
writeFileSync("e2e/out/sheet-agente.txt", sheetUrl);
saveResults("flow3.json");
await b.close();
