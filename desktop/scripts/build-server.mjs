// Prepara o servidor interno do aplicativo Windows em desktop/build/server:
//  - Next.js "standalone" (site completo, sem precisar do código-fonte nem de node_modules inteiro)
//  - worker de livros, seed e importador de dados empacotados com esbuild
//  - migrações SQL do Prisma
// Uso (na raiz do projeto): npm run desktop:build
import { execSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const DESKTOP = path.join(ROOT, "desktop");
const OUT = path.join(DESKTOP, "build", "server");
const DIST = path.join(ROOT, ".next-desktop");
const step = (m) => console.log(`\n[desktop:build] ${m}`);
const run = (cmd, env = {}) => execSync(cmd, { cwd: ROOT, stdio: "inherit", env: { ...process.env, ...env } });

step("Gerando o build standalone do Next.js (.next-desktop)");
rmSync(DIST, { recursive: true, force: true });
run("npx next build", { NEXT_OUTPUT_STANDALONE: "1", NEXT_TELEMETRY_DISABLED: "1" });

step("Copiando o servidor para desktop/build/server");
rmSync(OUT, { recursive: true, force: true });
cpSync(path.join(DIST, "standalone"), OUT, { recursive: true });
cpSync(path.join(DIST, "static"), path.join(OUT, ".next-desktop", "static"), { recursive: true });
cpSync(path.join(ROOT, "public"), path.join(OUT, "public"), { recursive: true });

step("Removendo arquivos que não podem ir no instalador");
const forbidden = (name) => /^\.env/.test(name) || ["storage", "e2e", "demo-assets", "tests", "desktop", "dados-exportados", ".git"].includes(name);
for (const name of readdirSync(OUT)) if (forbidden(name)) { rmSync(path.join(OUT, name), { recursive: true, force: true }); console.log(`  removido: ${name}`); }

step("Removendo pacotes que o servidor não usa em produção");
// sharp/@img: só para next/image (o app não usa). typescript: só para compilar.
for (const m of ["@img", "sharp", "typescript"]) {
  const p = path.join(OUT, "node_modules", m);
  if (existsSync(p)) { rmSync(p, { recursive: true, force: true }); console.log(`  removido: node_modules/${m}`); }
}

step("Garantindo o pdf.js completo (leitura dos livros no worker)");
const req = createRequire(path.join(ROOT, "package.json"));
const pdfjsSrc = path.dirname(req.resolve("pdfjs-dist/package.json"));
const pdfjsDest = path.join(OUT, "node_modules", "pdfjs-dist");
for (const rel of ["package.json", "LICENSE", "legacy/build/pdf.mjs", "legacy/build/pdf.worker.mjs", "standard_fonts", "cmaps"]) {
  const s = path.join(pdfjsSrc, rel);
  if (existsSync(s)) cpSync(s, path.join(pdfjsDest, rel), { recursive: true });
}

step("Empacotando worker, seed e importador com esbuild");
const esbuild = createRequire(path.join(DESKTOP, "package.json"))("esbuild");
await esbuild.build({
  absWorkingDir: ROOT,
  entryPoints: { worker: "scripts/worker.ts", seed: "scripts/seed.ts", "import-all": "scripts/import-all.ts" },
  outdir: path.join(OUT, "desktop-scripts"),
  outExtension: { ".js": ".cjs" },
  bundle: true,
  platform: "node",
  format: "cjs",
  target: "node22",
  packages: "external",
  tsconfig: path.join(ROOT, "tsconfig.json"),
  define: { "import.meta.url": "__fichasImportMetaUrl" },
  banner: { js: 'const __fichasImportMetaUrl = require("node:url").pathToFileURL(__filename).href;' },
  logLevel: "info",
});

step("Copiando as migrações do banco");
const migSrc = path.join(ROOT, "prisma", "migrations");
for (const d of readdirSync(migSrc)) {
  const f = path.join(migSrc, d, "migration.sql");
  if (statSync(path.join(migSrc, d)).isDirectory() && existsSync(f)) {
    mkdirSync(path.join(OUT, "prisma", "migrations", d), { recursive: true });
    cpSync(f, path.join(OUT, "prisma", "migrations", d, "migration.sql"));
  }
}

step("Copiando as fontes para a tela de carregamento");
const fonts = path.join(DESKTOP, "resources", "fonts");
mkdirSync(fonts, { recursive: true });
for (const f of ["cinzel.woff2", "source-sans-3.woff2", "LICENCAS.txt"]) cpSync(path.join(ROOT, "public", "fonts", f), path.join(fonts, f));

step("Conferindo dependências do servidor");
const sreq = createRequire(path.join(OUT, "desktop-scripts", "worker.cjs"));
for (const m of ["@prisma/client", "bcryptjs", "pdfjs-dist/legacy/build/pdf.mjs", "pdfjs-dist/legacy/build/pdf.worker.mjs", "next", "pdf-lib", "zod"]) {
  sreq.resolve(m);
  console.log(`  ok: ${m}`);
}
const engines = readdirSync(path.join(OUT, "node_modules", ".prisma", "client")).filter((f) => /engine|\.node$/.test(f));
if (!engines.some((f) => f.endsWith(".node"))) throw new Error("Motor do Prisma não encontrado no servidor standalone.");
console.log(`  motor do Prisma: ${engines.join(", ")}`);
step("Pronto.");
