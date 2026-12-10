// Teste do instalador no Windows (usado no GitHub Actions, numa máquina limpa):
// instala sem perguntas, confere atalhos e "Aplicativos instalados", abre o programa sem Node.js nem
// PostgreSQL no PATH, cria uma ficha, desinstala, confere que os dados ficaram, reinstala e confere a ficha.
// Uso (Windows): node desktop/tests/windows-install.mjs  (depois de npm run desktop:dist)
import { createRequire } from "node:module";
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { _electron } = require("playwright");
const DESKTOP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(DESKTOP, "dist", "teste-windows");
fs.mkdirSync(OUT, { recursive: true });
const results = [];
const metrics = {};
const check = (c, name, detail = "") => { results.push({ name, ok: !!c, detail }); console.log(`  ${c ? "✔" : "✘"} ${name}${detail ? " — " + detail : ""}`); return !!c; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const APPDATA_DIR = path.join(process.env.APPDATA, "Fichas RPG");
const ps = (cmd) => execFileSync("powershell.exe", ["-NoProfile", "-Command", cmd], { encoding: "utf8" }).trim();
const dirSize = (p) => { let t = 0; for (const e of fs.readdirSync(p, { withFileTypes: true })) { const f = path.join(p, e.name); t += e.isDirectory() ? dirSize(f) : fs.statSync(f).size; } return t; };
const mb = (b) => `${(b / 1024 / 1024).toFixed(1)} MB`;

const installer = fs.readdirSync(path.join(DESKTOP, "dist")).find((f) => /^Fichas-RPG-Setup-.*\.exe$/.test(f));
if (!check(installer, "Instalador gerado", installer)) process.exit(1);
const installerPath = path.join(DESKTOP, "dist", installer);
metrics.instalador = mb(fs.statSync(installerPath).size);

function uninstallEntry() {
  const out = ps(`Get-ItemProperty HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\* | Where-Object { $_.DisplayName -like 'Fichas RPG*' } | Select-Object DisplayName,DisplayVersion,InstallLocation,UninstallString | ConvertTo-Json`);
  return out ? JSON.parse(out) : null;
}
function install() {
  const t0 = Date.now();
  const r = spawnSync(installerPath, ["/S"], { timeout: 300_000 });
  return { code: r.status, ms: Date.now() - t0 };
}
async function waitGone(file, ms = 180_000) { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (!fs.existsSync(file)) return true; await sleep(1000); } return false; }

async function launch(exe) {
  // PATH mínimo: prova que o programa não depende de Node.js, PostgreSQL ou Docker instalados.
  const env = { ...process.env, PATH: `${process.env.SystemRoot}\\System32;${process.env.SystemRoot}`, FICHAS_RPG_E2E: "1", FICHAS_RPG_QUIET: "1" };
  delete env.FICHAS_RPG_DATA_DIR;
  const t0 = Date.now();
  const app = await _electron.launch({ executablePath: exe, env, timeout: 120_000 });
  const win = await app.firstWindow();
  let st = null;
  while (Date.now() - t0 < 180_000) { st = await app.evaluate(() => global.fichasTest?.state).catch(() => null); if (st === "ready" || st === "error") break; await sleep(250); }
  const ms = Date.now() - t0;
  if (st !== "ready") {
    for (const f of ["aplicativo.log", "banco.log", "servidor.log"]) {
      try { console.log(`\n----- ${f} (fim) -----\n${fs.readFileSync(path.join(APPDATA_DIR, "registros", f), "utf8").slice(-3000)}`); } catch {}
    }
  }
  if (st === "ready") await win.waitForURL(/^http:\/\/127\.0\.0\.1/, { timeout: 60_000 });
  return { app, win, st, ms, origin: await app.evaluate(() => global.fichasTest.origin) };
}
const call = (win, url, init) => win.evaluate(async ([u, i]) => { const r = await fetch(u, i); return { status: r.status, body: (r.headers.get("content-type") || "").includes("json") ? await r.json() : null }; }, [url, init]);
const jsonInit = (method, body) => ({ method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

async function memory() {
  // Soma da memória (working set) do programa, do servidor interno, do worker e do banco.
  const v = ps(`(Get-Process | Where-Object { $_.Path -like '*Fichas RPG*' } | Measure-Object WorkingSet64 -Sum).Sum`);
  return Number(v) || 0;
}

console.log("\n[1] Instalação em máquina limpa");
fs.rmSync(APPDATA_DIR, { recursive: true, force: true });
let r = install();
check(r.code === 0, "Instalação silenciosa concluída", `${r.ms} ms`);
let entry = uninstallEntry();
check(entry && entry.DisplayName === "Fichas RPG", "Aparece em Aplicativos instalados como Fichas RPG", entry && `${entry.DisplayName} ${entry.DisplayVersion}`);
const installDir = entry?.InstallLocation?.replace(/"/g, "") || path.join(process.env.LOCALAPPDATA, "Programs", "Fichas RPG");
const exe = path.join(installDir, "Fichas RPG.exe");
check(fs.existsSync(exe), "Programa instalado na pasta do usuário (sem administrador)", installDir);
metrics.instalado = mb(dirSize(installDir));
const desktopLnk = path.join(os.homedir(), "Desktop", "Fichas RPG.lnk");
const startLnk = path.join(process.env.APPDATA, "Microsoft", "Windows", "Start Menu", "Programs", "Fichas RPG.lnk");
check(fs.existsSync(desktopLnk), "Atalho na área de trabalho");
check(fs.existsSync(startLnk), "Atalho no menu Iniciar");
const target = ps(`(New-Object -ComObject WScript.Shell).CreateShortcut('${startLnk.replace(/'/g, "''")}').TargetPath`);
check(target.toLowerCase() === exe.toLowerCase(), "Atalho aponta para o programa instalado", target);

console.log("\n[2] Primeira abertura do programa instalado");
let a = await launch(exe);
metrics.primeiraAbertura = `${a.ms} ms`;
check(a.st === "ready", "Abre sem Docker, sem Node.js e sem PostgreSQL instalados", `${a.ms} ms`);
check(fs.existsSync(path.join(APPDATA_DIR, "banco", "PG_VERSION")), "Dados guardados em %APPDATA%\\Fichas RPG");
r = await call(a.win, `${a.origin}/api/auth/register`, jsonInit("POST", { name: "Mesa Windows", email: "mesa@windows.local", password: "senha-windows-123" }));
check(r.status === 200, "Conta criada");
r = await call(a.win, `${a.origin}/api/sheets`, jsonInit("POST", { kind: "dnd_pc", version: "dnd-5e-2024", name: "Ficha que precisa sobreviver" }));
check(r.status === 201, "Ficha criada");
r = await call(a.win, `${a.origin}/api/sheets/${r.body?.id}/export?format=pdf`);
check(r.status === 200, "PDF exportado no Windows");
await sleep(10_000);
metrics.memoriaEmRepouso = mb(await memory());
await a.win.screenshot({ path: path.join(OUT, "windows-app.png") });
metrics.bancoInicial = mb(dirSize(path.join(APPDATA_DIR, "banco")));
await a.app.close();
await sleep(2000);
check(!fs.existsSync(path.join(APPDATA_DIR, "banco", "postmaster.pid")), "Banco desligado de forma limpa ao fechar");
check((await memory()) === 0, "Nenhum processo do Fichas RPG ficou aberto");

a = await launch(exe);
metrics.reabertura = `${a.ms} ms`;
check(a.st === "ready", "Segunda abertura", `${a.ms} ms`);
await a.app.close();
await sleep(2000);

console.log("\n[3] Desinstalação preserva os dados");
const m = /^"([^"]+)"\s*(.*)$/.exec(entry.UninstallString) || [null, entry.UninstallString, ""];
spawnSync(m[1], [...m[2].split(/\s+/).filter(Boolean), "/S"], { timeout: 120_000 });
check(await waitGone(exe), "Programa removido pela desinstalação");
// O desinstalador silencioso do NSIS se copia para uma pasta temporária e continua depois que o
// processo chamado termina: espera ele acabar de tirar o registro e os atalhos.
for (let i = 0; i < 120 && (uninstallEntry() || fs.existsSync(desktopLnk) || fs.existsSync(startLnk)); i++) await new Promise((r) => setTimeout(r, 500));
check(!uninstallEntry(), "Some de Aplicativos instalados");
check(!fs.existsSync(desktopLnk) && !fs.existsSync(startLnk), "Atalhos removidos");
check(fs.existsSync(path.join(APPDATA_DIR, "banco", "PG_VERSION")), "Fichas e configurações continuam guardadas após desinstalar");

console.log("\n[4] Reinstalação");
r = install();
check(r.code === 0 && fs.existsSync(exe), "Reinstalação concluída");
a = await launch(exe);
check(a.st === "ready", "Abre após reinstalar");
r = await call(a.win, `${a.origin}/api/sheets`);
check((r.body?.sheets ?? []).some((s) => s.name === "Ficha que precisa sobreviver"), "Ficha criada antes continua lá (sessão mantida)");
await a.app.close();

const bad = results.filter((x) => !x.ok).length;
fs.writeFileSync(path.join(OUT, "resultado.json"), JSON.stringify({ metrics, results }, null, 2));
console.log("\nMedições:", JSON.stringify(metrics, null, 2));
if (process.env.GITHUB_STEP_SUMMARY) {
  fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `## Teste do instalador no Windows\n\n| Verificação | Resultado |\n|---|---|\n${results.map((x) => `| ${x.name} | ${x.ok ? "✅" : "❌"} ${x.detail || ""} |`).join("\n")}\n\n### Medições\n\n| Item | Valor |\n|---|---|\n${Object.entries(metrics).map(([k, v]) => `| ${k} | ${v} |`).join("\n")}\n`);
}
console.log(`Resumo instalador Windows: ${results.length - bad} aprovadas, ${bad} reprovadas.`);
process.exit(bad ? 1 : 0);
