// Executa os testes de interface em sequência contra um servidor já em execução (npm run start:all).
// Fluxos padrão (sem IA): 1, 2, 3, 5, 6, 7 e celular. O 7 precisa de LOCAL_SETTINGS=1.
// Fluxo 4 exige AI_PROVIDER=demo no servidor (respostas SIMULADAS): node e2e/run-e2e.mjs 4
// Fluxo 6b exige IA configurada e fora do ar, ex.: AI_PROVIDER=anthropic ANTHROPIC_API_KEY=x ANTHROPIC_BASE_URL=http://127.0.0.1:9
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
const FILES = { 1: "flow1-biblioteca.mjs", 2: "flow2-golias.mjs", 3: "flow3-agente.mjs", 4: "flow4-zoro.mjs", 5: "flow5-ameacas.mjs", 6: "flow6-fontes-json.mjs", "6b": "flow6b-ia-falha.mjs", 7: "flow7-dados-config.mjs", celular: "mobile.mjs" };
const args = process.argv.slice(2);
const list = args.length ? args : ["1", "2", "3", "5", "6", "7", "celular"];
for (const k of list) execFileSync("node", [`e2e/${FILES[k]}`], { stdio: "inherit" });
let ok = 0, bad = 0;
for (const f of readdirSync("e2e/out").filter((f) => f.endsWith(".json") && /^(flow|mobile)/.test(f)))
  for (const r of JSON.parse(readFileSync(`e2e/out/${f}`, "utf8"))) r.ok ? ok++ : bad++;
console.log(`\nResumo: ${ok} verificações aprovadas, ${bad} reprovadas (resultados em e2e/out/).`);
process.exit(bad ? 1 : 0);
