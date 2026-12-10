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
};
