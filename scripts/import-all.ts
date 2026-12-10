/**
 * Importa uma pasta criada por scripts/export-all.ts (usado pelo aplicativo Windows, menu Arquivo).
 * Uso: tsx scripts/import-all.ts <pasta>
 * A última linha da saída é um JSON com o resultado: {"ok":true,...} ou {"ok":false,"error":"..."}.
 */
import { prisma } from "../src/lib/db";
import { importAll, TransferError } from "../src/lib/transfer";

async function main() {
  const dir = process.argv[2];
  if (!dir) throw new TransferError("Informe a pasta exportada.");
  const r = await importAll(prisma, dir, (s) => console.log(`[importar] ${s}`));
  console.log(JSON.stringify({ ok: true, ...r }));
}
main()
  .catch((e) => {
    const known = e instanceof TransferError;
    if (!known) console.error("[importar] erro:", (e as Error).stack || e);
    console.log(JSON.stringify({ ok: false, error: known ? e.message : "Não foi possível importar os dados. Nada foi alterado no banco; veja o registro para detalhes." }));
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
