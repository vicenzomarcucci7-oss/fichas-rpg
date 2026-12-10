// Testes do aplicativo desktop com Playwright (_electron), cada cenário numa pasta temporária isolada.
// Uso: npm run desktop:test           (modo desenvolvimento: electron + desktop/)
//      DESKTOP_EXE=caminho/do/binário npm run desktop:test   (versão empacotada)
// Opcional: E2E_EXPORT_DIR=<pasta exportada> testa a importação; WEB_E2E=1 roda também os testes do site
// contra o servidor interno do aplicativo.
// O PostgreSQL não roda como root: no Linux, execute como usuário comum.
import { createRequire } from "node:module";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { _electron } = require("playwright");
const HERE = path.dirname(fileURLToPath(import.meta.url));
const DESKTOP = path.resolve(HERE, "..");
const ROOT = path.resolve(DESKTOP, "..");
const EXE = process.env.DESKTOP_EXE;
const OUT = process.env.DESKTOP_E2E_OUT || path.join(os.tmpdir(), "fichas-desktop-e2e");
const BASE_TMP = fs.mkdtempSync(path.join(os.tmpdir(), "fichas desktop ")); // espaço no caminho
fs.mkdirSync(OUT, { recursive: true });

const results = [];
const check = (cond, name, detail = "") => {
  results.push({ name, ok: !!cond, detail });
  console.log(`  ${cond ? "✔" : "✘"} ${name}${detail ? " — " + detail : ""}`);
  return !!cond;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const dataDir = (name) => path.join(BASE_TMP, name);

// Sem internet: o navegador interno usa um proxy inexistente (o endereço local continua acessível).
const OFFLINE = ["--proxy-server=http://127.0.0.1:9"];

async function launch(dir, env = {}) {
  const electronBin = require(path.join(DESKTOP, "node_modules", "electron"));
  const args = [...(EXE ? [] : [DESKTOP]), "--no-sandbox", ...OFFLINE];
  const t0 = Date.now();
  const app = await _electron.launch({
    executablePath: EXE || electronBin,
    args,
    env: { ...process.env, FICHAS_RPG_DATA_DIR: dir, FICHAS_RPG_E2E: "1", FICHAS_RPG_QUIET: "1", HTTP_PROXY: "http://127.0.0.1:9", HTTPS_PROXY: "http://127.0.0.1:9", NO_PROXY: "127.0.0.1,localhost", ...env },
    timeout: 60_000,
  });
  const win = await app.firstWindow();
  return { app, win, t0 };
}

async function waitState(app, want = ["ready", "error"], timeout = 120_000) {
  const t0 = Date.now();
  let s = null;
  while (Date.now() - t0 < timeout) {
    s = await app.evaluate(() => global.fichasTest?.state).catch(() => null);
    if (want.includes(s)) break;
    await sleep(200);
  }
  if (s !== "ready" && want.includes("ready")) await dumpLogs(app);
  return want.includes(s) ? s : null;
}

/** Mostra os registros do aplicativo quando algo inesperado acontece (diagnóstico no CI). */
const dumped = new Set();
async function dumpLogs(app) {
  const dir = await app.evaluate(() => global.fichasTest?.paths?.logs).catch(() => null);
  if (!dir || dumped.has(dir)) return;
  dumped.add(dir);
  for (const f of ["aplicativo.log", "banco.log", "servidor.log"]) {
    try {
      const t = fs.readFileSync(path.join(dir, f), "utf8");
      console.log(`\n----- ${f} (fim) -----\n${t.slice(-3000)}\n----------`);
      fs.copyFileSync(path.join(dir, f), path.join(OUT, `${path.basename(path.dirname(dir))}-${f}`));
    } catch { /* ainda não existe */ }
  }
}

const origin = (app) => app.evaluate(() => global.fichasTest.origin);
const call = (win, url, init) =>
  win.evaluate(async ([u, i]) => {
    const r = await fetch(u, i);
    const ct = r.headers.get("content-type") || "";
    return { status: r.status, body: ct.includes("json") ? await r.json() : null, head: ct.includes("pdf") ? new TextDecoder().decode((await r.arrayBuffer()).slice(0, 5)) : null };
  }, [url, init]);
const jsonInit = (method, body) => ({ method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

const ignoredPids = new Set();
const alive = (pid) => {
  if (!pid) return false;
  try { process.kill(pid, 0); } catch (e) { if (e.code !== "EPERM") return false; }
  try { return !/^\d+ \(.*\) Z/.test(fs.readFileSync(`/proc/${pid}/stat`, "utf8")); } catch { return process.platform === "win32"; } // processo "zumbi" já terminou
};
const pgPid = (dir) => { try { return Number(fs.readFileSync(path.join(dir, "banco", "postmaster.pid"), "utf8").split("\n")[0]); } catch { return null; } };
async function servicePids(app, dir) {
  const p = await app.evaluate(() => global.fichasTest.pids).catch(() => ({}));
  return { ...p, banco: pgPid(dir) };
}
function procsFor(dir) {
  if (process.platform === "win32") return []; // no Windows a conferência é feita pelos PIDs
  const r = spawnSync("ps", ["-eo", "pid,args"], { encoding: "utf8" });
  return r.stdout.split("\n").filter((l) => l.includes(dir) && !l.includes("ps -eo") && !ignoredPids.has(l.trim().split(/\s+/)[0]));
}
const portOpen = (port, host = "127.0.0.1") =>
  new Promise((resolve) => {
    const s = net.connect({ port, host, timeout: 1500 }, () => { s.destroy(); resolve(true); });
    s.on("error", () => resolve(false));
    s.on("timeout", () => { s.destroy(); resolve(false); });
  });

async function closeAndCheck(app, dir, label) {
  const o = await origin(app).catch(() => null);
  const pids = await servicePids(app, dir);
  const t0 = Date.now();
  await app.close();
  const pidGone = await (async () => { for (let i = 0; i < 50; i++) { if (!fs.existsSync(path.join(dir, "banco", "postmaster.pid"))) return true; await sleep(200); } return false; })();
  check(pidGone, `${label}: banco desligado de forma limpa ao fechar`, `${Date.now() - t0} ms`);
  await sleep(500);
  const left = Object.entries(pids).filter(([, pid]) => alive(pid)).map(([k, pid]) => `${k}:${pid}`);
  check(procsFor(dir).length === 0 && left.length === 0, `${label}: nenhum processo do aplicativo ficou rodando`, [...left, ...procsFor(dir)].join(" | ").slice(0, 200));
  if (o) check(!(await portOpen(Number(new URL(o).port))), `${label}: servidor interno fechado`);
}

const dndOnly = process.argv.includes("--rapido");
const timings = {};

// ---------------------------------------------------------------- 1) primeira abertura
console.log("\n[1] Primeira abertura (pasta com espaço e acento, sem internet, sem OCR, sem chave de IA)");
const D1 = dataDir("Usuário Primeira Vez");
const NO_OCR = { TESSERACT_BIN: path.join(BASE_TMP, "sem-tesseract"), PDFTOPPM_BIN: path.join(BASE_TMP, "sem-pdftoppm"), ANTHROPIC_API_KEY: "", AI_PROVIDER: "" };
let { app, win, t0 } = await launch(D1, NO_OCR);
await sleep(150);
await win.screenshot({ path: path.join(OUT, "01-carregando.png") }).catch(() => {});
let st = await waitState(app);
timings.primeira = Date.now() - t0;
check(st === "ready", "Primeira abertura conclui sem erro", `${timings.primeira} ms`);
await win.waitForURL(/^http:\/\/127\.0\.0\.1:\d+\//, { timeout: 30_000 });
const O1 = await origin(app);
check(/^http:\/\/127\.0\.0\.1:\d+$/.test(O1), "Janela abre o site no endereço local (sem navegador externo)", O1);
check((await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length)) === 1, "Uma janela própria aberta");
check(/Fichas RPG/.test(await win.title()), "Título da janela com o nome Fichas RPG", await win.title());
const prefs = await app.evaluate(({ BrowserWindow }) => { const w = BrowserWindow.getAllWindows()[0].webContents.getLastWebPreferences(); return { ci: w.contextIsolation, ni: w.nodeIntegration, sb: w.sandbox }; });
check(prefs.ci && !prefs.ni && prefs.sb, "Segurança: contextIsolation, sandbox e sem nodeIntegration", JSON.stringify(prefs));
check(await win.evaluate(() => typeof window.fichasDesktop === "undefined" && typeof require === "undefined"), "Páginas do site não recebem acesso ao sistema");
check(fs.existsSync(path.join(D1, "banco", "PG_VERSION")) && fs.existsSync(path.join(D1, "banco", "postmaster.pid")), "PostgreSQL embutido criado e ligado na pasta do usuário");
const appLog = fs.readFileSync(path.join(D1, "registros", "aplicativo.log"), "utf8");
check(/Aplicando migração 20261203172514_inicial/.test(appLog), "Migrações aplicadas na primeira abertura");
check(!appLog.includes(JSON.parse(fs.readFileSync(path.join(D1, "config", "desktop.json"), "utf8")).dbPassword), "Senha do banco não aparece nos registros");

// rede: servidor e banco só no endereço local
const extIp = Object.values(os.networkInterfaces()).flat().find((i) => i && i.family === "IPv4" && !i.internal)?.address;
if (extIp) check(!(await portOpen(Number(new URL(O1).port), extIp)), "Servidor interno não aceita conexões pela rede", extIp);

// seed: usuário de demonstração existe
let r = await call(win, `${O1}/api/auth/login`, jsonInit("POST", { email: "demo@fichas.local", password: "demo-fichas-123" }));
check(r.status === 200, "Seed: conta de demonstração criada", `status ${r.status}`);
await call(win, `${O1}/api/auth/logout`, { method: "POST" });

// conta criada pela tela (confere cookie de sessão no endereço local)
await win.goto(`${O1}/entrar`);
await win.getByRole("button", { name: /Criar uma conta|Não tem conta|cadastr/i }).click();
await win.getByLabel("Nome").fill("Mesa Desktop");
await win.getByLabel("E-mail").fill("mesa@desktop.local");
await win.getByLabel("Senha").fill("senha-desktop-123");
await win.getByRole("button", { name: "Criar conta" }).click();
check(await win.waitForURL(/\/fichas/, { timeout: 20_000 }).then(() => true).catch(() => false), "Criar conta e entrar pela tela");
await win.screenshot({ path: path.join(OUT, "02-fichas.png") });

r = await call(win, `${O1}/api/sheets`, jsonInit("POST", { kind: "dnd_pc", version: "dnd-5e-2024", name: "Thorin Desktop", params: { level: 3 } }));
const dndId = r.body?.id ?? r.body?.sheet?.id;
check(r.status === 201 || r.status === 200, "Ficha de D&D criada", `status ${r.status}`);
r = await call(win, `${O1}/api/sheets`, jsonInit("POST", { kind: "op_agent", version: "op-1", name: "Agente Desktop", params: { nex: 10 } }));
const opId = r.body?.id ?? r.body?.sheet?.id;
check(r.status === 201 || r.status === 200, "Ficha de Ordem Paranormal criada", `status ${r.status}`);
r = await call(win, `${O1}/api/sheets/${dndId}`);
const doc = r.body?.sheet?.doc ?? r.body?.doc;
if (doc) {
  doc.name = "Thorin Editado";
  r = await call(win, `${O1}/api/sheets/${dndId}`, jsonInit("PUT", { doc }));
  check(r.status === 200, "Ficha editada e salva", `status ${r.status}`);
} else check(false, "Ficha editada e salva", "documento não encontrado");
r = await call(win, `${O1}/api/sheets/${dndId}/export?format=pdf`);
check(r.status === 200 && r.head === "%PDF-", "Exportação de PDF da ficha de D&D");
r = await call(win, `${O1}/api/sheets/${opId}/export?format=pdf`);
check(r.status === 200 && r.head === "%PDF-", "Exportação de PDF da ficha de Ordem Paranormal");

await win.goto(`${O1}/fichas/${dndId}`);
await win.getByRole("button", { name: "Rolar dados" }).first().click();
await win.getByRole("group", { name: "Escolha o dado" }).getByRole("button", { name: "d20", exact: true }).click();
const hist = await win.getByTestId("dice-history").locator('[aria-label^="Dados:"]').first().getAttribute("aria-label").catch(() => "");
const n = Number((hist.match(/(\d+)/) ?? [])[1]);
check(n >= 1 && n <= 20, "Rolagem de dados funciona no aplicativo", hist.slice(0, 60));
await win.screenshot({ path: path.join(OUT, "03-dados.png") });

// IA: sem chave funciona; chave cadastrada pela tela fica criptografada no disco
r = await call(win, `${O1}/api/ai/status`);
check(r.status === 200 && !r.body?.available, "Sem chave de IA: aplicativo funciona e informa IA indisponível", JSON.stringify(r.body).slice(0, 120));
const fakeKey = "sk-ant-teste-" + "x".repeat(24) + "9876";
r = await call(win, `${O1}/api/settings/ai`, jsonInit("PUT", { apiKey: fakeKey }));
check(r.status === 200 && r.body?.keyHint === "…9876", "Configurações: chave de IA cadastrada (só os 4 últimos aparecem)");
const iaFile = path.join(D1, "arquivos", ".config", "ia.json");
check(fs.existsSync(iaFile) && !fs.readFileSync(iaFile, "utf8").includes("sk-ant"), "Chave de IA gravada criptografada no disco");

// livros: PDF com texto e página que exigiria OCR (OCR ausente)
const upload = async (file, title) =>
  win.evaluate(async ([o, bytes, t]) => {
    const fd = new FormData();
    fd.append("file", new Blob([new Uint8Array(bytes)], { type: "application/pdf" }), "livro.pdf");
    for (const [k, v] of Object.entries({ title: t, system: "dnd", version: "dnd-5e-2024", category: "suplemento", authorized: "sim" })) fd.append(k, v);
    const res = await fetch(`${o}/api/books`, { method: "POST", body: fd });
    return { status: res.status, body: await res.json() };
  }, [O1, [...fs.readFileSync(path.join(ROOT, "demo-assets", file))], title]);
r = await upload("livro-dnd-basico-DEMO.pdf", "Básico DEMO");
const bookId = r.body?.book?.id;
r = await upload("livro-dnd-suplemento-DEMO.pdf", "Suplemento DEMO");
const suplId = r.body?.book?.id;
const bookStatus = async (id, o = O1) => (await call(win, `${o}/api/books`)).body?.books?.find((b) => b.id === id);
let b1, b2;
for (let i = 0; i < 120; i++) {
  b1 = await bookStatus(bookId);
  b2 = await bookStatus(suplId);
  if (["pronto", "parcial", "erro"].includes(b1?.status) && ["pronto", "parcial", "erro"].includes(b2?.status)) break;
  await sleep(1000);
}
check(b1?.status === "pronto", "Worker processou PDF com texto selecionável", `${b1?.status}${b1?.error ? " — " + b1.error : ""}`);
check(["pronto", "parcial"].includes(b2?.status) && JSON.stringify(b2?.failedPages).includes("OCR"), "Página que exige OCR é marcada com motivo, sem derrubar nada", `${b2?.status} ${JSON.stringify(b2?.failedPages).slice(0, 120)}`);
r = await call(win, `${O1}/api/sources/search?q=${encodeURIComponent("dano")}&system=dnd`);
check(r.status === 200, "Busca nos livros indexados responde", `status ${r.status}`);

// segunda cópia do programa: não abre outra janela
const second = spawnSync(EXE || require(path.join(DESKTOP, "node_modules", "electron")), [...(EXE ? [] : [DESKTOP]), "--no-sandbox"], { env: { ...process.env, FICHAS_RPG_DATA_DIR: D1, FICHAS_RPG_QUIET: "1" }, timeout: 30_000 });
check(second.status === 0, "Abrir o programa de novo não cria uma segunda instância", `saída ${second.status}`);
check((await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length)) === 1, "Continua uma só janela");

await closeAndCheck(app, D1, "Fechar");

if (process.env.WEB_E2E === "1") {
  // Todos os testes de interface do site, agora contra o servidor interno do aplicativo (pasta nova, com OCR se houver).
  console.log("\n[1b] Testes do site (e2e/run-e2e.mjs) contra o servidor interno do aplicativo");
  const Dw = dataDir("Testes do site");
  const w = await launch(Dw, { HTTP_PROXY: "", HTTPS_PROXY: "" });
  check((await waitState(w.app)) === "ready", "Aplicativo pronto para os testes do site");
  const res = spawnSync("node", ["e2e/run-e2e.mjs"], { cwd: ROOT, env: { ...process.env, E2E_BASE: (await origin(w.app)).replace("127.0.0.1", "localhost") }, encoding: "utf8", timeout: 1_200_000 });
  fs.writeFileSync(path.join(OUT, "testes-do-site.log"), (res.stdout || "") + (res.stderr || ""));
  const m = /Resumo: (\d+) verificações aprovadas, (\d+) reprovadas/.exec(res.stdout || "");
  check(m && m[2] === "0", "Testes de interface do site passam no aplicativo desktop", m ? `${m[1]} aprovadas, ${m[2]} reprovadas` : `ver ${path.join(OUT, "testes-do-site.log")}`);
  await closeAndCheck(w.app, Dw, "Fechar após testes do site");
}

// ---------------------------------------------------------------- 2) reabrir: dados persistem
console.log("\n[2] Reabrir o aplicativo");
({ app, win, t0 } = await launch(D1, NO_OCR));
st = await waitState(app);
timings.reabertura = Date.now() - t0;
check(st === "ready", "Reabertura sem erro", `${timings.reabertura} ms`);
await win.waitForURL(/^http:\/\/127\.0\.0\.1/, { timeout: 30_000 });
const O2 = await origin(app);
r = await call(win, `${O2}/api/sheets`);
const names = (r.body?.sheets ?? []).map((s) => s.name).sort();
check(r.status === 200 && names.includes("Thorin Editado") && names.includes("Agente Desktop"), "Fichas continuam salvas e a sessão continua aberta", names.join(", "));
r = await call(win, `${O2}/api/settings/ai`);
check(r.body?.keyHint === "…9876", "Chave de IA continua configurada após reabrir");
check((await bookStatus(bookId, O2))?.status === "pronto", "Livro continua indexado após reabrir");
r = await call(win, `${O2}/api/settings/ai`, jsonInit("PUT", { removeKey: true }));
check(r.status === 200 && !r.body?.hasKey, "Chave de IA removida pela tela");

// ---------------------------------------------------------------- 3) fechamento à força
console.log("\n[3] Programa encerrado à força e aberto de novo");
// No Windows o processo aberto pelo Playwright pode ser só um intermediário: o processo principal
// do aplicativo é outro. Encerra à força o principal de verdade (o que o usuário fecharia).
const mainPid = await app.evaluate(() => process.pid);
const before = await servicePids(app, D1);
process.kill(mainPid, "SIGKILL");
if (app.process().pid !== mainPid) { try { process.kill(app.process().pid, "SIGKILL"); } catch {} }
let orphans = [];
for (let i = 0; i < 20; i++) { await sleep(500); orphans = ["server", "worker"].filter((k) => alive(before[k])); if (!orphans.length) break; }
check(!orphans.length, "Servidor e processador de livros terminam junto com o programa (mesmo à força)", orphans.join(", "));
if (orphans.length && process.platform === "win32") {
  // Diagnóstico: quem do Fichas RPG ainda está vivo depois do encerramento forçado
  const list = spawnSync("powershell.exe", ["-NoProfile", "-Command", "Get-CimInstance Win32_Process | Where-Object { $_.ExecutablePath -like '*Fichas RPG*' -or $_.ExecutablePath -like '*embedded-postgres*' } | ForEach-Object { '{0} pai={1} {2}' -f $_.ProcessId, $_.ParentProcessId, ($_.CommandLine.Substring(0, [Math]::Min(220, $_.CommandLine.Length))) }"], { encoding: "utf8" });
  console.log(`    processos após o encerramento forçado (main=${mainPid}, server=${before.server}, worker=${before.worker}):\n${list.stdout}`);
}
// Subprocessos do Chromium órfãos do SIGKILL do próprio teste não contam como vazamento do aplicativo.
for (const l of procsFor(D1)) if (/electron|fichas/i.test(l) && !/postgres/.test(l)) ignoredPids.add(l.trim().split(/\s+/)[0]);
({ app, win, t0 } = await launch(D1, NO_OCR));
st = await waitState(app);
check(st === "ready", "Abre normalmente depois de um encerramento forçado", `${Date.now() - t0} ms`);
await win.waitForURL(/^http:\/\/127\.0\.0\.1/, { timeout: 30_000 });
r = await call(win, `${await origin(app)}/api/sheets`);
check((r.body?.sheets ?? []).length === 2, "Nenhuma ficha perdida após encerramento forçado");
await closeAndCheck(app, D1, "Fechar após recuperação");

// ---------------------------------------------------------------- 4) atualização com migração nova
console.log("\n[4] Atualização do aplicativo com mudança no banco");
const serverDir = EXE ? path.join(path.dirname(EXE), "resources", "server") : path.join(DESKTOP, "build", "server");
const fakeMig = path.join(serverDir, "prisma", "migrations", "29990101000000_teste_atualizacao");
let canFake = true;
try {
  fs.mkdirSync(fakeMig, { recursive: true });
  fs.writeFileSync(path.join(fakeMig, "migration.sql"), 'CREATE TABLE IF NOT EXISTS "_teste_atualizacao" ("id" INTEGER);\n');
} catch { canFake = false; }
if (canFake) {
  ({ app, win } = await launch(D1, NO_OCR));
  st = await waitState(app);
  fs.rmSync(fakeMig, { recursive: true, force: true });
  check(st === "ready", "Abre depois da atualização");
  const backups = fs.readdirSync(path.join(D1, "copias-de-seguranca")).filter((d) => d.startsWith("banco-"));
  check(backups.length >= 1, "Cópia de segurança do banco feita antes de atualizar", backups.join(", "));
  check(/Aplicando migração 29990101000000_teste_atualizacao/.test(fs.readFileSync(path.join(D1, "registros", "aplicativo.log"), "utf8")), "Migração nova aplicada");
  await win.waitForURL(/^http:\/\/127\.0\.0\.1/, { timeout: 30_000 });
  r = await call(win, `${await origin(app)}/api/sheets`);
  check((r.body?.sheets ?? []).length === 2, "Fichas preservadas após a atualização");
  await closeAndCheck(app, D1, "Fechar após atualização");
} else check(true, "Atualização simulada ignorada (pasta do servidor só leitura)");

// ---------------------------------------------------------------- 5) falha de inicialização
console.log("\n[5] Falha ao iniciar mostra explicação e permite tentar de novo");
const D5 = dataDir("Falha");
fs.mkdirSync(path.join(D5, "banco"), { recursive: true });
fs.writeFileSync(path.join(D5, "banco", "arquivo-estranho.txt"), "não apagar");
({ app, win } = await launch(D5));
st = await waitState(app, ["error", "ready"], 60_000);
check(st === "error", "Problema no banco leva à tela de erro (sem carregamento infinito)");
await win.getByRole("button", { name: "Tentar novamente" }).waitFor({ timeout: 10_000 }).catch(() => {});
check(await win.getByText("A pasta do banco de dados existe, mas está incompleta").isVisible().catch(() => false), "Mensagem de erro em português");
await win.screenshot({ path: path.join(OUT, "04-erro.png") });
check(fs.existsSync(path.join(D5, "banco", "arquivo-estranho.txt")), "Nenhum arquivo do usuário foi apagado");
fs.rmSync(path.join(D5, "banco"), { recursive: true, force: true });
await win.getByRole("button", { name: "Tentar novamente" }).click();
st = await waitState(app, ["ready"], 120_000);
check(st === "ready", "Tentar novamente funciona depois de resolvido o problema");
await closeAndCheck(app, D5, "Fechar após nova tentativa");

// ---------------------------------------------------------------- 6) trazer dados do Docker
if (process.env.E2E_EXPORT_DIR) {
  console.log("\n[6] Trazer dados exportados da versão Docker");
  const D6 = dataDir("Importação");
  ({ app, win } = await launch(D6));
  st = await waitState(app);
  await win.waitForURL(/^http:\/\/127\.0\.0\.1/, { timeout: 30_000 });
  const O6 = await origin(app);
  const man = JSON.parse(fs.readFileSync(path.join(process.env.E2E_EXPORT_DIR, "fichas-rpg-dados.json"), "utf8"));
  const res = await app.evaluate((_e, dir) => global.fichasTest.importFrom(dir), process.env.E2E_EXPORT_DIR);
  check(res.ok && res.counts.Sheet === man.counts.Sheet && res.counts.Book === man.counts.Book, "Importação traz todas as fichas e livros", JSON.stringify(res.counts));
  const users = fs.readFileSync(path.join(process.env.E2E_EXPORT_DIR, "tabelas", "Sheet.ndjson"), "utf8").trim().split("\n").map((l) => JSON.parse(l).userId);
  const topUser = users.sort((a, b) => users.filter((x) => x === b).length - users.filter((x) => x === a).length)[0];
  const email = fs.readFileSync(path.join(process.env.E2E_EXPORT_DIR, "tabelas", "User.ndjson"), "utf8").trim().split("\n").map((l) => JSON.parse(l)).find((u) => u.id === topUser)?.email;
  await win.waitForURL(/\/entrar/, { timeout: 15_000 }).catch(() => {});
  r = await call(win, `${O6}/api/auth/login`, jsonInit("POST", { email, password: "senha-e2e-123" }));
  check(r.status === 200, "Entrar com a mesma senha da versão Docker", email);
  r = await call(win, `${O6}/api/sheets`);
  check((r.body?.sheets ?? []).length === users.filter((u) => u === topUser).length, "Fichas da conta importada aparecem", `${(r.body?.sheets ?? []).length}`);
  const sheet = r.body?.sheets?.[0];
  if (sheet) {
    const pdf = await call(win, `${O6}/api/sheets/${sheet.id}/export?format=pdf`);
    check(pdf.status === 200 && pdf.head === "%PDF-", "PDF de ficha importada é gerado");
  }
  r = await call(win, `${O6}/api/sources/search?q=${encodeURIComponent("dano")}`);
  check(r.status === 200, "Busca nos livros importados responde");
  const again = await app.evaluate((_e, dir) => global.fichasTest.importFrom(dir), process.env.E2E_EXPORT_DIR);
  check(!again.ok && /já tem fichas/.test(again.error), "Segunda importação é recusada para não misturar dados", again.error);
  check(!fs.existsSync(path.join(D6, "arquivos", ".config", "ia.json")), "Chave de IA não é transferida");
  await closeAndCheck(app, D6, "Fechar após importação");
}

const ok = results.filter((r) => r.ok).length;
const bad = results.length - ok;
fs.writeFileSync(path.join(OUT, "resultado.json"), JSON.stringify({ timings, results }, null, 2));
console.log(`\nTempos: primeira abertura ${timings.primeira} ms, reabertura ${timings.reabertura} ms`);
console.log(`Resumo desktop: ${ok} verificações aprovadas, ${bad} reprovadas (capturas em ${OUT}).`);
if (!bad) fs.rmSync(BASE_TMP, { recursive: true, force: true });
process.exit(bad ? 1 : 0);
