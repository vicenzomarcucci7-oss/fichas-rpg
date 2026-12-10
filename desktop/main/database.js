// Banco PostgreSQL 16 embutido (binários do projeto embedded-postgres).
// Usa pg_ctl para iniciar e parar: no Windows ele funciona mesmo com usuário administrador
// e o desligamento é sempre limpo ("fast"), sem matar o processo à força.
const { spawn, execFileSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const { Client } = require("pg");

const USER = "fichas";
const DB_NAME = "fichas";

class FriendlyError extends Error {
  constructor(message, detail) {
    super(message);
    this.detail = detail;
  }
}

function exe(binDir, name) {
  return path.join(binDir, process.platform === "win32" ? `${name}.exe` : name);
}

/**
 * Roda initdb/pg_ctl e espera o processo TERMINAR (evento "exit"). Não espera os canais de saída
 * fecharem: no Windows o postgres iniciado pelo pg_ctl herda esses canais e os manteria abertos.
 */
function run(file, args, opts = {}) {
  return new Promise((resolve) => {
    let stdout = "";
    let stderr = "";
    let done = false;
    const child = spawn(file, args, { windowsHide: true, env: { ...process.env, LC_MESSAGES: "C" }, stdio: ["ignore", "pipe", "pipe"] });
    const finish = (code, error) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      setTimeout(() => { child.stdout.destroy(); child.stderr.destroy(); resolve({ code, stdout, stderr, error }); }, 100);
    };
    const timer = setTimeout(() => { try { child.kill(); } catch {} finish(1, new Error("tempo esgotado")); }, opts.timeout ?? 120_000);
    child.stdout.on("data", (d) => { stdout += d; });
    child.stderr.on("data", (d) => { stderr += d; });
    child.on("error", (e) => finish(1, e));
    child.on("exit", (code) => finish(code ?? 1, code ? new Error(`código ${code}`) : undefined));
  });
}

class LocalDatabase {
  constructor({ binDir, dataDir, configDir, logFile, password, log }) {
    Object.assign(this, { binDir, dataDir, configDir, logFile, password, log });
    this.port = null;
    this.running = false;
  }

  hasCluster() {
    return fs.existsSync(path.join(this.dataDir, "PG_VERSION"));
  }

  /** Cria o banco na primeira abertura. Devolve true se criou agora. */
  async ensureCluster() {
    if (this.hasCluster()) return false;
    if (fs.existsSync(this.dataDir) && fs.readdirSync(this.dataDir).length) {
      throw new FriendlyError("A pasta do banco de dados existe, mas está incompleta. Nada foi apagado.", `Pasta: ${this.dataDir}`);
    }
    if (!fs.existsSync(exe(this.binDir, "initdb"))) throw new FriendlyError("Arquivos do banco de dados não encontrados. Reinstale o Fichas RPG.", this.binDir);
    // Cria numa pasta temporária e só depois renomeia: uma falha no meio não deixa banco pela metade.
    const tmp = `${this.dataDir}.criando`;
    fs.rmSync(tmp, { recursive: true, force: true });
    const pwfile = path.join(this.configDir, `.pw-${process.pid}`);
    fs.writeFileSync(pwfile, this.password + "\n", { mode: 0o600 });
    try {
      const r = await run(exe(this.binDir, "initdb"), ["-D", tmp, "-U", USER, `--pwfile=${pwfile}`, "--auth=scram-sha-256", "-E", "UTF8", "--locale=C", "--no-instructions"]);
      fs.appendFileSync(this.logFile, r.stdout + r.stderr);
      if (r.code !== 0) throw new FriendlyError("Não foi possível criar o banco de dados local.", r.stderr.slice(-2000));
    } finally {
      fs.rmSync(pwfile, { force: true });
    }
    fs.rmSync(this.dataDir, { recursive: true, force: true }); // só chega aqui se a pasta estava vazia ou não existia
    fs.renameSync(tmp, this.dataDir);
    this.log.info("Banco de dados local criado.");
    return true;
  }

  /** Um banco que ficou ligado (ex.: o aplicativo foi fechado à força) é desligado com segurança. */
  async stopLeftover() {
    if (!fs.existsSync(path.join(this.dataDir, "postmaster.pid"))) return;
    const st = await run(exe(this.binDir, "pg_ctl"), ["status", "-D", this.dataDir], { timeout: 15_000 });
    if (st.code === 0) {
      this.log.warn("Banco de dados ainda estava ligado de uma sessão anterior; desligando com segurança.");
      await run(exe(this.binDir, "pg_ctl"), ["stop", "-D", this.dataDir, "-m", "fast", "-w", "-t", "60"], { timeout: 90_000 });
    }
  }

  async start(port) {
    this.port = port;
    const opts = [
      `-p ${port}`,
      "-c listen_addresses=127.0.0.1", // só este computador
      "-c unix_socket_directories=",
      "-c max_connections=40",
      "-c shared_buffers=64MB",
      "-c logging_collector=off",
    ].join(" ");
    const r = await run(exe(this.binDir, "pg_ctl"), ["start", "-D", this.dataDir, "-l", this.logFile, "-w", "-t", "90", "-o", opts], { timeout: 120_000 });
    if (r.code !== 0) {
      this.log.error(`pg_ctl start falhou (código ${r.code}): ${(r.stdout + r.stderr).trim().slice(-2000)} ${r.error && r.error.message ? r.error.message : ""}`);
      throw new FriendlyError("Não foi possível iniciar o banco de dados local.", (r.stderr || r.stdout || (r.error && r.error.message) || "").slice(-2000));
    }
    this.running = true;
    await this.ensureDatabase();
  }

  client(database = DB_NAME) {
    return new Client({ host: "127.0.0.1", port: this.port, user: USER, password: this.password, database });
  }

  async ensureDatabase() {
    const c = this.client("postgres");
    await c.connect();
    try {
      const r = await c.query("SELECT 1 FROM pg_database WHERE datname = $1", [DB_NAME]);
      if (!r.rowCount) {
        await c.query(`CREATE DATABASE ${DB_NAME} ENCODING 'UTF8' TEMPLATE template0`);
        this.log.info("Base de dados criada.");
      }
    } finally {
      await c.end();
    }
  }

  url() {
    return `postgresql://${USER}:${encodeURIComponent(this.password)}@127.0.0.1:${this.port}/${DB_NAME}?schema=public&connection_limit=10`;
  }

  /** Desligamento imediato (desligamento do Windows ou saída inesperada do programa). */
  stopSync() {
    if (!this.running) return;
    try {
      execFileSync(exe(this.binDir, "pg_ctl"), ["stop", "-D", this.dataDir, "-m", "fast", "-w", "-t", "15"], { windowsHide: true, timeout: 20_000, stdio: "ignore" });
    } catch { /* na próxima abertura o banco é conferido */ }
    this.running = false;
  }

  async stop() {
    if (!this.running) return;
    const r = await run(exe(this.binDir, "pg_ctl"), ["stop", "-D", this.dataDir, "-m", "fast", "-w", "-t", "60"], { timeout: 90_000 });
    if (r.code !== 0) this.log.warn(`pg_ctl stop: ${(r.stderr || r.stdout).trim()}`);
    else this.log.info("Banco de dados desligado.");
    this.running = false;
  }
}

module.exports = { LocalDatabase, FriendlyError };
