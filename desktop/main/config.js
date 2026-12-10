// Configuração local do aplicativo (pasta "config", arquivo desktop.json, permissão restrita).
// Guarda a senha do banco local, o segredo das sessões e a chave que protege a chave de IA.
// A chave de proteção da IA é cifrada pelo cofre do sistema (safeStorage / DPAPI no Windows).
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const { safeStorage } = require("electron");

const random = () => crypto.randomBytes(32).toString("hex");

async function load(dir, log) {
  const file = path.join(dir, "desktop.json");
  let cfg = {};
  try {
    cfg = JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (e) {
    if (e.code !== "ENOENT") log.warn(`Configuração local ilegível, criando outra: ${e.message}`);
  }
  let changed = false;
  if (typeof cfg.dbPassword !== "string") { cfg.dbPassword = random(); changed = true; }
  if (typeof cfg.sessionSecret !== "string") { cfg.sessionSecret = random(); changed = true; }

  let settingsKey = null;
  const p = cfg.settingsKey;
  try {
    if (p && p.enc === "safeStorage") settingsKey = (await safeStorage.decryptStringAsync(Buffer.from(p.data, "base64"))).result;
    else if (p && p.enc === "none") settingsKey = p.data;
  } catch (e) {
    log.warn("Não foi possível abrir a chave de proteção das configurações; será preciso cadastrar a chave de IA de novo.");
  }
  if (!settingsKey || !/^[0-9a-f]{64}$/.test(settingsKey)) {
    settingsKey = random();
    cfg.settingsKey = await protect(settingsKey, log);
    changed = true;
  }
  const save = () => {
    const tmp = file + ".tmp";
    fs.writeFileSync(tmp, JSON.stringify(cfg, null, 2), { mode: 0o600 });
    fs.renameSync(tmp, file);
  };
  if (changed) save();
  return { cfg, settingsKey, save };
}

async function protect(value, log) {
  if (await safeStorage.isAsyncEncryptionAvailable()) return { enc: "safeStorage", data: (await safeStorage.encryptStringAsync(value)).toString("base64") };
  log.warn("Cofre do sistema indisponível: a chave de proteção fica só com a permissão de arquivo do usuário.");
  return { enc: "none", data: value };
}

module.exports = { load };
