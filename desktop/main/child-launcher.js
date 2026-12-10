// Roda um script do servidor interno e encerra junto com o aplicativo principal, mesmo se ele
// for fechado à força (no Windows os processos filhos não terminam sozinhos).
// O aplicativo mantém o stdin deste processo aberto; quando ele some, o stdin fecha.
const path = require("node:path");

const target = path.resolve(process.argv[2]);
process.argv.splice(1, 1); // para o script, argv[1] volta a ser ele mesmo
const bye = () => process.exit(0);
process.stdin.on("end", bye);
process.stdin.on("close", bye);
process.stdin.on("error", bye);
process.stdin.resume();
process.stdin.unref(); // não impede scripts curtos (seed, importação) de terminarem
// Reforço: confere de tempos em tempos se o aplicativo principal ainda existe.
const parent = Number(process.env.FICHAS_RPG_PARENT_PID);
if (parent) {
  setInterval(() => {
    try { process.kill(parent, 0); } catch (e) { if (e.code === "ESRCH") bye(); }
  }, 1500).unref();
}
require(target);
