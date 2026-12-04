// Fluxo 4 (IA em modo DEMONSTRAÇÃO – respostas SIMULADAS): gerar Zoro em D&D nível 8,
// recriar como agente NEX 35%, verificar independência e sugerir uma habilidade mantendo atributos.
import { readFileSync } from "node:fs";
import { BASE, browser, check, shot, fetchBytes, saveResults } from "./lib.mjs";

const user = JSON.parse(readFileSync("e2e/out/user.json", "utf8"));
const { b, ctx } = await browser();
const page = await ctx.newPage();
console.log("Fluxo 4 – Zoro (IA SIMULADA)");
await page.goto(`${BASE}/entrar`);
await page.getByLabel("E-mail").fill(user.email);
await page.getByLabel("Senha").fill(user.password);
await page.getByRole("button", { name: "Entrar" }).click();
await page.waitForURL(/\/fichas/);
const step = (name) => page.getByRole("navigation", { name: "Etapas" }).getByRole("button", { name }).click();
const getJson = async (u) => JSON.parse((await fetchBytes(ctx, u)).body.toString());

const st = await getJson("/api/ai/status");
check(st.available && st.simulated, "Provedor de demonstração ativo (respostas simuladas)", st.reason);

// "Crie o Zoro" sem sistema nem intenção: o sistema pergunta
await page.goto(BASE);
await page.getByLabel(/O que você quer criar/).fill("Crie o Zoro");
await page.getByRole("button", { name: "Começar" }).click();
await page.waitForURL(/\/criar\?pedido=/);
await page.getByTestId("parsed").waitFor();
const q = (await page.getByTestId("parsed").textContent()).replace(/\s+/g, " ");
check(/Em qual sistema/.test(q) && /jogar com Zoro ou enfrentá-lo/.test(q), "“Crie o Zoro” pergunta o sistema e se é para jogar ou enfrentar", q.slice(0, 200));
await page.getByRole("radio", { name: /Dungeons & Dragons/ }).click();
check(await page.getByRole("heading", { name: /Para jogar ou para enfrentar/ }).count() > 0, "Depois do sistema, pergunta “para jogar ou para enfrentar?”");
// pedido completo: sistema, referência e nível
await page.goto(BASE);
await page.getByLabel(/O que você quer criar/).fill("Crie o Zoro em D&D nível 8");
await page.getByRole("button", { name: "Começar" }).click();
await page.waitForURL(/\/criar\?pedido=/);
await page.getByTestId("parsed").waitFor();
await page.getByRole("radio", { name: /Personagem de D&D/ }).click();
const summary = (await page.getByTestId("summary").textContent()).replace(/\s+/g, " ");
check(/referência: Zoro/.test(summary) && /nível 8/.test(summary) && /A IA sugere/.test(summary), "Resumo editável mostra pedido, fontes e decisões delegadas antes de gerar", summary.slice(0, 220));
await page.getByRole("button", { name: "Criar e gerar proposta" }).click();
await page.waitForURL(/\/fichas\/[^/?]+/);
await page.getByTestId("proposal").waitFor({ timeout: 60000 });
const prop = (await page.getByTestId("proposal").textContent()).replace(/\s+/g, " ");
check(/SIMULADO/.test(prop), "Proposta exibida antes de aplicar e marcada como SIMULADA");
check(/Como a referência virou ficha/.test(prop) && /espada/i.test(prop), "Mapa “como a referência virou ficha” (três espadas)", prop.match(/Como a referência virou ficha.{0,200}/)?.[0]);
await shot(page, "15-zoro-proposta");
await page.getByRole("button", { name: "Aplicar selecionado" }).click();
await page.waitForTimeout(2500);
const zUrl = page.url().split("?")[0];
const zApi = zUrl.replace(BASE, "").replace("/fichas/", "/api/sheets/");
const z = await getJson(zApi);
check(z.doc.kind === "dnd_pc" && z.doc.build.level === 8 && !!z.doc.build.classId, "Zoro gerado como personagem de D&D nível 8", z.computed.subtitle);
const hb = z.doc.features.filter((f) => f.homebrew);
check(hb.every((f) => f.cost || f.limits || f.recovery), "Homebrew sugerido vem rotulado com custo/limites/recuperação", hb.map((f) => f.name).join(", "));
check(z.computed.issues.some((i) => /homebrew/.test(i.message)) || hb.length === 0, "Modo “somente livros” avisa homebrew não aprovado");
await shot(page, "16-zoro-aplicado");

// recriar como agente NEX 35%
await page.getByRole("link", { name: "Recriar em outro sistema" }).click();
await page.getByLabel("Novo tipo de ficha").selectOption("op_agent");
await page.getByLabel("NEX").selectOption("35");
const firstTrait = page.getByRole("group", { name: /Traços escolhidos/ }).getByRole("checkbox").first();
if (await firstTrait.count()) await firstTrait.check();
await page.getByRole("button", { name: "Criar ficha independente" }).click();
await page.waitForURL((u) => /\/fichas\/[^/]+$/.test(u.pathname) && !u.pathname.endsWith(zUrl.split("/").pop()));
const aUrl = page.url();
const aApi = aUrl.replace(BASE, "").replace("/fichas/", "/api/sheets/");
let a = await getJson(aApi);
check(a.doc.kind === "op_agent" && a.doc.build.nex === 35 && a.originSheetId === z.id, "Recriado como agente NEX 35% (cópia independente, origem registrada)", a.doc.name);
await step(/Básico e NEX/);
await page.getByLabel("Nome do agente").fill("Zoro (agente)");
await step(/Atributos/);
for (const [l, v] of [["Agilidade (AGI)", 2], ["Força (FOR)", 3], ["Intelecto (INT)", 0], ["Presença (PRE)", 1], ["Vigor (VIG)", 3]]) await page.getByLabel(l).fill(String(v));
await page.getByLabel(/Confirmar atributos/).check();
await page.waitForTimeout(2500);
const zAfter = await getJson(zApi);
check(zAfter.doc.name === z.doc.name && zAfter.doc.kind === "dnd_pc" && zAfter.doc.build.level === 8, "Ficha original não mudou ao editar a recriação", `${zAfter.doc.name} / ${a.doc.name} → Zoro (agente)`);

// sugerir só habilidades mantendo atributos confirmados
await step(/Sugestões da IA/);
await page.getByLabel(/Sugerir habilidades/).fill("uma habilidade de combate com três lâminas");
await page.getByRole("button", { name: "Sugerir habilidades" }).click();
await page.getByTestId("proposal").waitFor();
await page.getByRole("button", { name: "Aplicar selecionado" }).click();
await page.waitForTimeout(2500);
a = await getJson(aApi);
const at = a.doc.build.attributes;
check(at.agi === 2 && at.for === 3 && at.int === 0 && at.pre === 1 && at.vig === 3 && a.doc.features.length > 0, "Sugestão adicionou habilidade sem alterar os atributos do usuário", JSON.stringify(at));
// gerar build completo com atributos confirmados: a IA não toca no que foi confirmado
await page.getByLabel("Gerar a partir de uma ideia").fill("Zoro, espadachim de três espadas");
await page.getByRole("button", { name: "Gerar proposta" }).click();
await page.getByTestId("proposal").waitFor();
const p2 = (await page.getByTestId("proposal").textContent()).replace(/\s+/g, " ");
await page.getByRole("button", { name: "Aplicar selecionado" }).click();
await page.waitForTimeout(2500);
a = await getJson(aApi);
check(JSON.stringify(a.doc.build.attributes) === JSON.stringify(at) && /confirmados/.test(p2), "Geração combinada preserva atributos confirmados", p2.match(/Mantidos por estarem confirmados[^.]*/)?.[0]);
await shot(page, "17-agente-recriado");
saveResults("flow4.json");
await b.close();
