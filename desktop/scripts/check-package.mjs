// Confere o que realmente vai para o instalador: nada de .env, chaves, bancos, livros ou dados pessoais.
// Uso: node scripts/check-package.mjs [pasta-desempacotada]   (padrão: dist/win-unpacked ou dist/linux-unpacked)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DESKTOP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dist = path.join(DESKTOP, "dist");
const target = process.argv[2] || ["win-unpacked", "linux-unpacked"].map((d) => path.join(dist, d)).find((d) => fs.existsSync(d));
if (!target || !fs.existsSync(target)) { console.error("Pasta do pacote não encontrada. Gere o pacote antes."); process.exit(1); }

const FORBIDDEN_NAMES = [/^\.env(\..*)?$/, /^ia\.json$/, /^desktop\.json$/, /^PG_VERSION$/, /^postmaster\.pid$/, /^session-secret$/, /\.(pem|key|p12|pfx|sqlite|db|dump)$/i, /^id_(rsa|ed25519)/];
const FORBIDDEN_DIRS = ["storage", "e2e", "demo-assets", "dados-exportados", ".git", "tests", "banco", "registros", "copias-de-seguranca"];
const SECRET_RE = /sk-ant-[A-Za-z0-9_-]{20,}|-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----/;
const problems = [];
let files = 0;
let bytes = 0;

function walk(dir, rel = "") {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    const r = rel ? `${rel}/${e.name}` : e.name;
    if (e.isDirectory()) {
      // pastas "tests"/"e2e" dentro de pacotes de terceiros não são do projeto
      if (FORBIDDEN_DIRS.includes(e.name) && !r.includes("node_modules/")) problems.push(`pasta proibida: ${r}`);
      walk(p, r);
      continue;
    }
    if (!e.isFile()) continue;
    files++;
    const st = fs.statSync(p);
    bytes += st.size;
    if (FORBIDDEN_NAMES.some((re) => re.test(e.name))) problems.push(`arquivo proibido: ${r}`);
    if (/\.(js|cjs|mjs|json|txt|html|yml|yaml|md)$/.test(e.name) && st.size < 20 * 1024 * 1024 && SECRET_RE.test(fs.readFileSync(p, "utf8"))) problems.push(`possível chave/segredo em: ${r}`);
    if (/\.pdf$/i.test(e.name) && !r.includes("node_modules/")) problems.push(`PDF no pacote (livro/ficha pessoal?): ${r}`);
  }
}
walk(target);
// O .asar é um arquivo único: confere também a lista interna
const asar = path.join(target, "resources", "app.asar");
if (fs.existsSync(asar)) {
  const head = fs.readFileSync(asar);
  const size = head.readUInt32LE(12);
  const header = head.subarray(16, 16 + size).toString("utf8");
  for (const bad of ['".env"', '"storage"', '"e2e"', '"tests"', '"ia.json"', '"desktop.json"']) if (header.includes(bad)) problems.push(`app.asar contém ${bad}`);
}
// O pacote precisa ter o servidor completo (o electron-builder já descartou node_modules uma vez).
const server = path.join(target, "resources", "server");
for (const rel of ["server.js", "node_modules/next/package.json", "node_modules/@prisma/client/package.json", "node_modules/pdfjs-dist/legacy/build/pdf.mjs", "desktop-scripts/worker.cjs", "desktop-scripts/seed.cjs", "desktop-scripts/import-all.cjs", "prisma/migrations", ".next-desktop/static", "public/fonts/cinzel.woff2"]) {
  if (!fs.existsSync(path.join(server, rel))) problems.push(`faltando no servidor: ${rel}`);
}
const engineDir = path.join(server, "node_modules", ".prisma", "client");
if (!fs.existsSync(engineDir) || !fs.readdirSync(engineDir).some((f) => f.endsWith(".node"))) problems.push("faltando o motor do Prisma");
const pgDir = path.join(target, "resources", "app.asar.unpacked", "node_modules", "@embedded-postgres");
if (!fs.existsSync(pgDir) || !fs.readdirSync(pgDir).length) problems.push("faltando os binários do PostgreSQL");
if (!fs.existsSync(path.join(target, "resources", "app.asar.unpacked", "main", "child-launcher.js"))) problems.push("faltando main/child-launcher.js fora do asar");
console.log(`Pacote conferido: ${target}`);
console.log(`  ${files} arquivos, ${(bytes / 1024 / 1024).toFixed(1)} MB após instalar`);
if (problems.length) {
  console.error("PROBLEMAS ENCONTRADOS:\n  " + problems.join("\n  "));
  process.exit(1);
}
console.log("  Nenhum arquivo confidencial ou pessoal encontrado.");
