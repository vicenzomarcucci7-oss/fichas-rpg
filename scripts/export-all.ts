/**
 * Exporta todas as fichas, livros, modelos e contas para uma pasta (sem a chave de IA e sem sessões).
 * Usado pelo exportar-dados.bat para levar os dados do Docker para o aplicativo Windows.
 * Uso: npx tsx scripts/export-all.ts <pasta-de-saida>
 */
import { prisma } from "../src/lib/db";
import { exportAll } from "../src/lib/transfer";

async function main() {
  const out = process.argv[2];
  if (!out) throw new Error("Informe a pasta de saída.");
  const m = await exportAll(prisma, out, (s) => console.log(`[exportar] ${s}`));
  console.log(`[exportar] Pronto: ${m.counts.Sheet} ficha(s), ${m.counts.Book} livro(s), ${m.files} PDF(s).`);
}
main().catch((e) => { console.error(`[exportar] Erro: ${(e as Error).message}`); process.exitCode = 1; }).finally(() => prisma.$disconnect());
