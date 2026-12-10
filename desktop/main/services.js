// Processos internos (servidor do site, processador de livros e scripts), rodando com o próprio
// Node.js do Electron (ELECTRON_RUN_AS_NODE): o usuário não precisa instalar Node.js.
const { spawn } = require("node:child_process");
const http = require("node:http");
const net = require("node:net");
const path = require("node:path");
const { FriendlyError } = require("./database");

const LAUNCHER = path.join(__dirname, "child-launcher.js").replace(`app.asar${path.sep}`, `app.asar.unpacked${path.sep}`);

/** Pede ao sistema uma porta livre só no endereço local (evita conflito com outros programas). */
function freePort() {
  return new Promise((resolve, reject) => {
    const s = net.createServer();
    s.unref();
    s.on("error", reject);
    s.listen(0, "127.0.0.1", () => {
      const { port } = s.address();
      s.close(() => resolve(port));
    });
  });
}

function nodeProcess(script, args, { cwd, env, logStream }) {
  const child = spawn(process.execPath, [LAUNCHER, script, ...args], {
    cwd,
    env: { ...process.env, ...env, ELECTRON_RUN_AS_NODE: "1", FICHAS_RPG_PARENT_PID: String(process.pid) },
    windowsHide: true,
    stdio: ["pipe", "pipe", "pipe"],
  });
  child.stdin.on("error", () => {});
  if (logStream) {
    child.stdout.on("data", (d) => logStream.write(d));
    child.stderr.on("data", (d) => logStream.write(d));
  }
  return child;
}

function stopChild(child, timeout = 8000) {
  if (!child || child.exitCode !== null || child.signalCode !== null) return Promise.resolve();
  return new Promise((resolve) => {
    const t = setTimeout(() => { try { child.kill("SIGKILL"); } catch {} resolve(); }, timeout);
    child.once("exit", () => { clearTimeout(t); resolve(); });
    try { child.kill("SIGTERM"); } catch { clearTimeout(t); resolve(); }
  });
}

/** Roda um script até o fim e devolve a saída (usado para seed e importação). */
function runScript(script, args, opts) {
  return new Promise((resolve) => {
    const child = nodeProcess(script, args, { ...opts, logStream: null });
    let out = "";
    let err = "";
    child.stdout.on("data", (d) => { out += d; opts.logStream?.write(d); });
    child.stderr.on("data", (d) => { err += d; opts.logStream?.write(d); });
    child.on("error", (e) => resolve({ code: 1, out, err: err + e.message }));
    child.on("exit", (code) => resolve({ code: code ?? 1, out, err }));
  });
}

function httpStatus(url) {
  return new Promise((resolve) => {
    const req = http.get(url, { timeout: 3000 }, (res) => { res.resume(); resolve(res.statusCode); });
    req.on("error", () => resolve(0));
    req.on("timeout", () => { req.destroy(); resolve(0); });
  });
}

/** Servidor do site (Next.js standalone). */
class WebServer {
  constructor({ dir, env, logStream, log, registry }) {
    Object.assign(this, { dir, env, logStream, log, registry });
    this.child = null;
    this.port = null;
  }
  get origin() { return `http://127.0.0.1:${this.port}`; }
  async start(port) {
    this.port = port;
    this.stopping = false;
    this.child = nodeProcess("server.js", [], { cwd: this.dir, env: { ...this.env, PORT: String(port), HOSTNAME: "127.0.0.1" }, logStream: this.logStream });
    const child = this.child;
    this.registry?.set("server", child.pid);
    let exited = false;
    child.once("exit", (code) => {
      exited = true;
      this.registry?.set("server", null);
      if (!this.stopping) { this.log.error(`Servidor interno parou (código ${code}).`); this.onCrash?.(code); }
    });
    const t0 = Date.now();
    while (Date.now() - t0 < 90_000) {
      if (exited) throw new FriendlyError("O servidor interno do Fichas RPG não conseguiu iniciar.");
      const s = await httpStatus(`${this.origin}/entrar`);
      if (s >= 200 && s < 500) return;
      await new Promise((r) => setTimeout(r, 250));
    }
    throw new FriendlyError("O servidor interno do Fichas RPG demorou demais para responder.");
  }
  async stop() {
    this.stopping = true;
    await stopChild(this.child);
    this.child = null;
  }
}

/** Processador de livros: se cair, volta sozinho (com limite), sem derrubar o aplicativo. */
class BookWorker {
  constructor({ dir, env, logStream, log, registry }) {
    Object.assign(this, { dir, env, logStream, log, registry });
    this.child = null;
    this.restarts = [];
    this.stopping = false;
  }
  start() {
    this.stopping = false;
    this.child = nodeProcess("desktop-scripts/worker.cjs", [], { cwd: this.dir, env: this.env, logStream: this.logStream });
    this.registry?.set("worker", this.child.pid);
    this.child.once("exit", (code) => {
      this.child = null;
      this.registry?.set("worker", null);
      if (this.stopping) return;
      const now = Date.now();
      this.restarts = this.restarts.filter((t) => now - t < 60_000);
      if (this.restarts.length >= 5) {
        this.log.error("Processador de livros parou várias vezes seguidas; ele volta na próxima abertura do aplicativo.");
        return;
      }
      this.restarts.push(now);
      this.log.warn(`Processador de livros parou (código ${code}); reiniciando.`);
      setTimeout(() => !this.stopping && this.start(), 2000);
    });
  }
  get running() { return !!this.child; }
  async stop() {
    this.stopping = true;
    await stopChild(this.child);
    this.child = null;
  }
}

module.exports = { freePort, runScript, WebServer, BookWorker };
