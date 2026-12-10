// Pastas usadas pelo aplicativo. Os dados pessoais ficam sempre na pasta do usuário do Windows
// (%APPDATA%\Fichas RPG), nunca na pasta de instalação: assim sobrevivem a atualizações e desinstalação.
const fs = require("node:fs");
const path = require("node:path");
const { app } = require("electron");

function setupDataDir() {
  // Usado só pelos testes automáticos para trabalhar numa pasta temporária isolada.
  if (process.env.FICHAS_RPG_DATA_DIR) app.setPath("userData", path.resolve(process.env.FICHAS_RPG_DATA_DIR));
}

function resolvePaths() {
  const root = app.getPath("userData");
  const p = {
    root,
    db: path.join(root, "banco"),
    files: path.join(root, "arquivos"), // livros, modelos de ficha e configurações (.config)
    config: path.join(root, "config"),
    logs: path.join(root, "registros"),
    backups: path.join(root, "copias-de-seguranca"),
  };
  for (const k of ["root", "files", "config", "logs", "backups"]) fs.mkdirSync(p[k], { recursive: true });
  p.server = app.isPackaged ? path.join(process.resourcesPath, "server") : path.join(__dirname, "..", "build", "server");
  const pkg = process.platform === "win32" ? "windows-x64" : process.platform === "linux" ? "linux-x64" : null;
  if (!pkg) throw new Error(`Sistema não suportado: ${process.platform}`);
  p.pgBin = path
    .join(__dirname, "..", "node_modules", "@embedded-postgres", pkg, "native", "bin")
    .replace(`app.asar${path.sep}`, `app.asar.unpacked${path.sep}`);
  p.resources = path.join(__dirname, "..", "resources");
  return p;
}

module.exports = { setupDataDir, resolvePaths };
