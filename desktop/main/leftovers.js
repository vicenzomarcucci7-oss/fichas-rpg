// Anota os processos internos em uso. Se o aplicativo for fechado à força (Gerenciador de Tarefas,
// queda de energia, travamento), a próxima abertura encerra o que tiver sobrado da vez anterior,
// para nada ficar preso aos arquivos de dados.
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");

function isOurs(pid) {
  try {
    if (process.platform === "win32") {
      const out = execFileSync("tasklist", ["/FI", `PID eq ${pid}`, "/FO", "CSV", "/NH"], { encoding: "utf8", windowsHide: true, timeout: 10_000 });
      const name = out.trim().split(",")[0]?.replace(/"/g, "");
      return !!name && name.toLowerCase() === path.basename(process.execPath).toLowerCase();
    }
    return fs.readFileSync(`/proc/${pid}/cmdline`, "utf8").includes("child-launcher");
  } catch {
    return false;
  }
}

function alive(pid) {
  try { process.kill(pid, 0); return true; } catch (e) { return e.code === "EPERM"; }
}

class ProcessRegistry {
  constructor(configDir, log) {
    this.file = path.join(configDir, "processos.json");
    this.log = log;
    this.pids = {};
  }
  set(role, pid) {
    if (pid) this.pids[role] = pid; else delete this.pids[role];
    try {
      if (Object.keys(this.pids).length) fs.writeFileSync(this.file, JSON.stringify(this.pids));
      else fs.rmSync(this.file, { force: true });
    } catch (e) { this.log.warn(`Não foi possível anotar os processos internos: ${e.message}`); }
  }
  /** Encerra processos internos que sobraram de uma execução fechada à força. */
  async cleanup() {
    let old = {};
    try { old = JSON.parse(fs.readFileSync(this.file, "utf8")); } catch { return; }
    for (const [role, pid] of Object.entries(old)) {
      if (!Number.isInteger(pid) || pid === process.pid || !alive(pid) || !isOurs(pid)) continue;
      this.log.warn(`Encerrando processo interno que sobrou da última vez (${role}, ${pid}).`);
      try { process.kill(pid, "SIGKILL"); } catch {}
      for (let i = 0; i < 50 && alive(pid); i++) await new Promise((r) => setTimeout(r, 100));
    }
    fs.rmSync(this.file, { force: true });
  }
}

module.exports = { ProcessRegistry };
