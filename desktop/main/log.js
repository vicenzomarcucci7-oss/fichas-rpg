// Registros locais (pasta "registros"). Nunca grave senhas, chaves ou variáveis de ambiente aqui.
const fs = require("node:fs");
const path = require("node:path");

const MAX = 5 * 1024 * 1024;

function rotate(file) {
  try {
    if (fs.statSync(file).size > MAX) fs.renameSync(file, file + ".1");
  } catch { /* arquivo ainda não existe */ }
}

/** Abre um registro. Com stream: false, só prepara o caminho (o arquivo é escrito por outro processo). */
function openLog(dir, name, { stream = true } = {}) {
  const file = path.join(dir, name);
  rotate(file);
  return { file, stream: stream ? fs.createWriteStream(file, { flags: "a" }) : null };
}

function createLogger(dir) {
  const { file, stream } = openLog(dir, "aplicativo.log");
  const write = (level, msg) => {
    const line = `${new Date().toISOString()} [${level}] ${msg}\n`;
    stream.write(line);
    if (!process.env.FICHAS_RPG_QUIET) process.stdout.write(line);
  };
  return {
    file,
    info: (m) => write("info", m),
    warn: (m) => write("aviso", m),
    error: (m, e) => write("erro", e ? `${m}: ${(e && e.stack) || e}` : m),
    close: () => new Promise((r) => stream.end(r)),
  };
}

/** Lê o fim de um arquivo de registro (para mensagens de erro). */
function tail(file, bytes = 4000) {
  try {
    const st = fs.statSync(file);
    const fd = fs.openSync(file, "r");
    const len = Math.min(bytes, st.size);
    const buf = Buffer.alloc(len);
    fs.readSync(fd, buf, 0, len, st.size - len);
    fs.closeSync(fd);
    return buf.toString("utf8");
  } catch {
    return "";
  }
}

module.exports = { createLogger, openLog, tail };
