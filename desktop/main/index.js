// Fichas RPG para Windows: abre o site numa janela própria, com banco de dados, servidor
// e processador de livros embutidos. Nada é exposto na rede: tudo escuta só em 127.0.0.1.
const fs = require("node:fs");
const path = require("node:path");
const { app, BrowserWindow, Menu, dialog, ipcMain, session, shell } = require("electron");
const { setupDataDir, resolvePaths } = require("./paths");
const { createLogger, openLog } = require("./log");
const config = require("./config");
const { LocalDatabase, FriendlyError } = require("./database");
const { migrate, listMigrations } = require("./migrate");
const { freePort, runScript, WebServer, BookWorker } = require("./services");
const { ProcessRegistry } = require("./leftovers");

setupDataDir();
if (!app.requestSingleInstanceLock()) {
  // Já existe um Fichas RPG aberto: ele recebe o aviso e mostra a janela.
  app.quit();
} else {
  main();
}

function main() {
  const paths = resolvePaths();
  const log = createLogger(paths.logs);
  // O banco.log é escrito pelo próprio PostgreSQL: no Windows ele não abre um arquivo que o app esteja segurando.
  const dbLog = openLog(paths.logs, "banco.log", { stream: false });
  const serverLog = openLog(paths.logs, "servidor.log");
  const workerLog = openLog(paths.logs, "processador-de-livros.log");
  log.info(`Fichas RPG ${app.getVersion()} iniciando (Electron ${process.versions.electron}, ${process.platform}-${process.arch}).`);

  let win = null;
  let db = null;
  let server = null;
  let worker = null;
  let registry = null;
  let state = "starting"; // starting | ready | error | stopping
  let origin = null;
  const splashFile = path.join(paths.resources, "splash.html");
  const splashUrl = require("node:url").pathToFileURL(splashFile).href;

  app.on("second-instance", () => {
    if (!win) return;
    if (win.isMinimized()) win.restore();
    win.show();
    win.focus();
  });

  function status(message) {
    log.info(`Etapa: ${message}`);
    win?.webContents.send("splash:status", { message });
  }

  function serviceEnv(cfgState) {
    const env = {
      NODE_ENV: "production",
      NEXT_TELEMETRY_DISABLED: "1",
      DATABASE_URL: db.url(),
      STORAGE_DIR: paths.files,
      SESSION_SECRET: cfgState.cfg.sessionSecret,
      SETTINGS_ENCRYPTION_KEY: cfgState.settingsKey,
      LOCAL_SETTINGS: "1",
    };
    // OCR é opcional: usa o Tesseract/Poppler se o usuário tiver instalado (PATH ou pasta padrão).
    if (process.platform === "win32" && !process.env.TESSERACT_BIN) {
      const t = path.join(process.env.ProgramFiles || "C:\\Program Files", "Tesseract-OCR", "tesseract.exe");
      if (fs.existsSync(t)) env.TESSERACT_BIN = t;
    }
    return env;
  }

  /** Copia o banco (desligado) antes de aplicar uma atualização da estrutura dos dados. */
  function backupBeforeUpdate(cfg) {
    const bundled = listMigrations(path.join(paths.server, "prisma", "migrations"));
    const known = Array.isArray(cfg.migrations) ? cfg.migrations : [];
    if (!bundled.some((m) => !known.includes(m))) return;
    const dest = path.join(paths.backups, `banco-${new Date().toISOString().replace(/[:.]/g, "-")}`);
    log.info(`Atualização do banco pendente: copiando o banco para ${dest}`);
    fs.cpSync(paths.db, dest, { recursive: true, filter: (src) => path.basename(src) !== "postmaster.pid" });
    const old = fs.readdirSync(paths.backups).filter((d) => d.startsWith("banco-")).sort();
    for (const d of old.slice(0, Math.max(0, old.length - 3))) fs.rmSync(path.join(paths.backups, d), { recursive: true, force: true });
  }

  async function boot() {
    state = "starting";
    status("Preparando seus arquivos...");
    const cfgState = await config.load(paths.config, log);
    const { cfg } = cfgState;

    registry = registry || new ProcessRegistry(paths.config, log);
    await registry.cleanup();
    db = new LocalDatabase({ binDir: paths.pgBin, dataDir: paths.db, configDir: paths.config, logFile: dbLog.file, password: cfg.dbPassword, log });
    await db.stopLeftover();
    const created = await db.ensureCluster();
    if (!created) backupBeforeUpdate(cfg);

    status("Carregando seus personagens...");
    await db.start(await freePort());
    const client = db.client();
    await client.connect();
    let result;
    try {
      result = await migrate(client, path.join(paths.server, "prisma", "migrations"), log);
    } finally {
      await client.end();
    }
    cfg.migrations = result.all;
    cfgState.save();

    const env = serviceEnv(cfgState);
    if (!cfg.seeded) {
      const r = await runScript("desktop-scripts/seed.cjs", [], { cwd: paths.server, env, logStream: serverLog.stream });
      if (r.code !== 0) throw new FriendlyError("Não foi possível preparar os dados iniciais.", r.err.slice(-2000));
      cfg.seeded = true;
      cfgState.save();
    }

    status("Preparando a biblioteca...");
    server = new WebServer({ dir: paths.server, env, logStream: serverLog.stream, log, registry });
    await server.start(await freePort());
    origin = server.origin;
    server.onCrash = () => state === "ready" && fail(new FriendlyError("O servidor interno do Fichas RPG parou de funcionar."));
    worker = new BookWorker({ dir: paths.server, env, logStream: workerLog.stream, log, registry });
    worker.start();

    status("Finalizando a inicialização...");
    state = "ready";
    await win.loadURL(`${origin}/`);
    log.info("Fichas RPG pronto.");
  }

  async function stopServices() {
    await worker?.stop().catch((e) => log.error("Parando o processador de livros", e));
    await server?.stop().catch((e) => log.error("Parando o servidor", e));
    await db?.stop().catch((e) => log.error("Parando o banco", e));
    worker = server = null;
  }

  async function fail(e) {
    state = "error";
    log.error("Falha na inicialização", e);
    if (e && e.detail) log.error(`Detalhe: ${e.detail}`);
    await stopServices();
    if (!win) return;
    const message = e instanceof FriendlyError ? e.message : "Aconteceu um erro inesperado ao abrir o Fichas RPG.";
    const detail = `${e instanceof FriendlyError ? e.detail || "" : e?.message || e}\nRegistros: ${paths.logs}`.trim();
    if (!win.webContents.getURL().startsWith("file:")) await win.loadFile(splashFile);
    win.webContents.send("splash:status", { error: message, detail });
  }

  async function start() {
    try {
      await boot();
    } catch (e) {
      await fail(e);
    }
  }

  // ---------- segurança ----------
  const sameOrigin = (u) => {
    try { return !!origin && new URL(u).origin === origin; } catch { return false; }
  };
  const openOutside = (u) => {
    try {
      const p = new URL(u).protocol;
      if (p === "https:" || p === "http:" || p === "mailto:") shell.openExternal(u);
    } catch { /* endereço inválido: ignora */ }
  };
  const securePrefs = { contextIsolation: true, nodeIntegration: false, sandbox: true, webviewTag: false, spellcheck: false, plugins: true };

  app.on("web-contents-created", (_e, contents) => {
    contents.on("will-navigate", (ev, url) => {
      if (sameOrigin(url) || url === splashUrl) return;
      ev.preventDefault();
      openOutside(url);
    });
    contents.on("will-attach-webview", (ev) => ev.preventDefault());
    contents.setWindowOpenHandler(({ url }) => {
      // PDF exportado e "Ver fonte" abrem numa janela do próprio aplicativo; links externos, no navegador.
      if (sameOrigin(url)) {
        return { action: "allow", overrideBrowserWindowOptions: { width: 1000, height: 800, backgroundColor: "#0d0d0e", autoHideMenuBar: true, webPreferences: securePrefs } };
      }
      openOutside(url);
      return { action: "deny" };
    });
  });

  const fromSplash = (ev) => ev.senderFrame && ev.senderFrame.url === splashUrl;
  ipcMain.handle("splash:retry", (ev) => { if (fromSplash(ev) && state === "error") start(); });
  ipcMain.handle("splash:open-logs", (ev) => { if (fromSplash(ev)) shell.openPath(paths.logs); });
  ipcMain.handle("splash:quit", (ev) => { if (fromSplash(ev)) app.quit(); });

  // ---------- trazer dados do Docker ----------
  async function importFrom(dir, { ask = true } = {}) {
    if (state !== "ready") return { ok: false, error: "O aplicativo ainda está iniciando." };
    if (ask) {
      const { response } = await dialog.showMessageBox(win, {
        type: "question",
        buttons: ["Importar", "Cancelar"],
        defaultId: 0,
        cancelId: 1,
        title: "Trazer dados da versão Docker",
        message: "Importar as fichas, livros e contas desta pasta?",
        detail: "Isso só funciona com o aplicativo ainda vazio (sem fichas, livros ou modelos). As contas criadas aqui serão trocadas pelas da versão Docker; use o mesmo e-mail e senha de lá para entrar. A chave de IA não é copiada: cadastre-a de novo em Configurações. Os dados do Docker não são alterados.",
      });
      if (response !== 0) return { ok: false, canceled: true };
    }
    log.info("Importação de dados iniciada.");
    await worker.stop();
    const r = await runScript("desktop-scripts/import-all.cjs", [dir], { cwd: paths.server, env: serviceEnv(await config.load(paths.config, log)), logStream: serverLog.stream });
    worker.start();
    let res;
    try { res = JSON.parse(r.out.trim().split("\n").pop()); } catch { res = { ok: false, error: "Não foi possível importar os dados. Veja os registros para detalhes." }; }
    log.info(`Importação terminou: ${res.ok ? "ok" : res.error}`);
    if (ask) {
      if (res.ok) {
        const c = res.counts || {};
        await dialog.showMessageBox(win, {
          type: "info",
          title: "Dados importados",
          message: "Pronto! Os dados foram trazidos.",
          detail: `${c.Sheet || 0} ficha(s), ${c.Book || 0} livro(s), ${c.SheetTemplate || 0} modelo(s) e ${c.User || 0} conta(s). Entre com o mesmo e-mail e senha que você usava no Docker.${res.warnings?.length ? `\n\nAvisos:\n- ${res.warnings.slice(0, 8).join("\n- ")}` : ""}`,
        });
      } else {
        await dialog.showMessageBox(win, { type: "error", title: "Importação não realizada", message: res.error || "Não foi possível importar." });
      }
    }
    if (res.ok) await win.loadURL(`${origin}/entrar`);
    return res;
  }

  async function chooseImportFolder() {
    const r = await dialog.showOpenDialog(win, { title: "Escolha a pasta exportada da versão Docker", properties: ["openDirectory"] });
    if (!r.canceled && r.filePaths[0]) await importFrom(r.filePaths[0]);
  }

  if (process.env.FICHAS_RPG_E2E === "1") {
    global.fichasTest = {
      importFrom: (dir) => importFrom(dir, { ask: false }),
      paths,
      get state() { return state; },
      get origin() { return origin; },
      get pids() { return { server: server?.child?.pid ?? null, worker: worker?.child?.pid ?? null }; },
    };
  }

  // ---------- menu ----------
  function buildMenu() {
    return Menu.buildFromTemplate([
      {
        label: "Arquivo",
        submenu: [
          { label: "Trazer dados da versão Docker...", click: chooseImportFolder },
          { label: "Abrir pasta dos meus dados", click: () => shell.openPath(paths.root) },
          { type: "separator" },
          { label: "Sair", role: "quit", accelerator: "Alt+F4" },
        ],
      },
      {
        label: "Editar",
        submenu: [
          { label: "Desfazer", role: "undo" },
          { label: "Refazer", role: "redo" },
          { type: "separator" },
          { label: "Recortar", role: "cut" },
          { label: "Copiar", role: "copy" },
          { label: "Colar", role: "paste" },
          { label: "Selecionar tudo", role: "selectAll" },
        ],
      },
      {
        label: "Exibir",
        submenu: [
          { label: "Página inicial", click: () => origin && win?.loadURL(`${origin}/`) },
          { label: "Recarregar", role: "reload" },
          { type: "separator" },
          { label: "Aumentar letra", role: "zoomIn" },
          { label: "Diminuir letra", role: "zoomOut" },
          { label: "Tamanho normal", role: "resetZoom" },
          { type: "separator" },
          { label: "Tela cheia", role: "togglefullscreen" },
        ],
      },
      {
        label: "Ajuda",
        submenu: [
          { label: "Abrir registros (para relatar um problema)", click: () => shell.openPath(paths.logs) },
          {
            label: "Sobre o Fichas RPG",
            click: () => dialog.showMessageBox(win, { type: "info", title: "Sobre", message: `Fichas RPG ${app.getVersion()}`, detail: `Fichas de D&D 5e e Ordem Paranormal.\n\nSeus dados ficam neste computador, em:\n${paths.root}` }),
          },
        ],
      },
    ]);
  }

  // ---------- encerramento ----------
  let stopped = false;
  app.on("before-quit", (ev) => {
    if (stopped) return;
    ev.preventDefault();
    if (state === "stopping") return;
    state = "stopping";
    log.info("Encerrando o Fichas RPG...");
    const guard = setTimeout(() => { log.warn("Encerramento demorou demais; saindo."); stopped = true; app.exit(0); }, 45_000);
    stopServices().finally(async () => {
      clearTimeout(guard);
      log.info("Encerrado.");
      await log.close();
      stopped = true;
      app.quit();
    });
  });
  app.on("window-all-closed", () => app.quit());
  for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => app.quit());
  // Último recurso: se o programa sair sem passar pelo encerramento normal, o banco é desligado mesmo assim.
  process.on("exit", () => db?.stopSync());

  app.whenReady().then(async () => {
    session.defaultSession.setPermissionRequestHandler((_wc, permission, cb) => cb(permission === "clipboard-sanitized-write"));
    session.defaultSession.setPermissionCheckHandler((_wc, permission) => permission === "clipboard-sanitized-write");
    // Sem corretor ortográfico: ele baixaria dicionários da internet (o app funciona offline).
    session.defaultSession.setSpellCheckerEnabled(false);
    Menu.setApplicationMenu(buildMenu());
    win = new BrowserWindow({
      width: 1280,
      height: 860,
      minWidth: 480,
      minHeight: 560,
      title: "Fichas RPG",
      backgroundColor: "#0d0d0e",
      icon: path.join(paths.resources, "icon.png"),
      show: false,
      webPreferences: { ...securePrefs, preload: path.join(__dirname, "..", "preload", "splash.js") },
    });
    win.once("ready-to-show", () => win.show());
    win.on("closed", () => { win = null; });
    // Windows desligando ou reiniciando: não há tempo para o encerramento normal.
    win.on("session-end", () => { log.info("Windows encerrando a sessão; desligando o banco."); worker?.stop(); server?.stop(); db?.stopSync(); });
    await win.loadFile(splashFile);
    await start();
  });
}
