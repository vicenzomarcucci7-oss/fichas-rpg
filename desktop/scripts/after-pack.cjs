// Copia o servidor interno (build/server) para dentro do pacote, em resources/server.
// Feito aqui porque o "extraResources" do electron-builder descarta pastas node_modules.
const fs = require("node:fs");
const path = require("node:path");

const SKIP = (name) => /^\.env/.test(name) || name.endsWith(".map");

exports.default = async function afterPack(context) {
  const src = path.join(__dirname, "..", "build", "server");
  if (!fs.existsSync(path.join(src, "server.js"))) throw new Error("Servidor não encontrado em desktop/build/server. Rode npm run desktop:build antes.");
  const resources = context.electronPlatformName === "darwin" ? path.join(context.appOutDir, `${context.packager.appInfo.productFilename}.app`, "Contents", "Resources") : path.join(context.appOutDir, "resources");
  const dest = path.join(resources, "server");
  fs.rmSync(dest, { recursive: true, force: true });
  fs.cpSync(src, dest, { recursive: true, filter: (p) => !SKIP(path.basename(p)) });
  console.log(`  • servidor interno copiado para ${path.relative(context.appOutDir, dest)}`);

  if (context.electronPlatformName === "win32") prepareWindowsPostgres(resources);
};

/**
 * Binários do PostgreSQL no Windows:
 *  - inclui o runtime do Visual C++ (vcruntime140/msvcp140) ao lado do postgres.exe, porque nem todo
 *    Windows 11 tem o "Visual C++ Redistributable" instalado (distribuição app-local, permitida pela Microsoft);
 *  - remove arquivos que o banco não usa (interface do pgAdmin, módulos de teste, bibliotecas estáticas).
 */
function prepareWindowsPostgres(resources) {
  const native = path.join(resources, "app.asar.unpacked", "node_modules", "@embedded-postgres", "windows-x64", "native");
  const bin = path.join(native, "bin");
  if (!fs.existsSync(path.join(bin, "postgres.exe"))) throw new Error(`postgres.exe não encontrado em ${bin}`);
  const sys = path.join(process.env.SystemRoot || "C:\\Windows", "System32");
  for (const dll of ["vcruntime140.dll", "vcruntime140_1.dll", "msvcp140.dll"]) {
    const from = path.join(sys, dll);
    if (!fs.existsSync(from)) throw new Error(`${dll} não encontrado em ${sys}: instale o Visual C++ Redistributable na máquina de build.`);
    fs.copyFileSync(from, path.join(bin, dll));
  }
  let removed = 0;
  const drop = (dir, test) => {
    if (!fs.existsSync(dir)) return;
    for (const f of fs.readdirSync(dir)) if (test(f)) { fs.rmSync(path.join(dir, f), { recursive: true, force: true }); removed++; }
  };
  drop(bin, (f) => /^wx.*\.dll$/i.test(f) || ["testplug.dll", "libcurl.dll"].includes(f.toLowerCase()));
  drop(path.join(native, "lib"), (f) => /^test_.*\.dll$/i.test(f) || /\.lib$/i.test(f) || ["regress.dll"].includes(f.toLowerCase()));
  drop(native, (f) => ["include", "doc", "pgAdmin 4", "symbols"].includes(f));
  console.log(`  • PostgreSQL para Windows: runtime do Visual C++ incluído, ${removed} arquivo(s) desnecessário(s) removido(s)`);
}
