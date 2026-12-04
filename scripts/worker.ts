/**
 * Worker de segundo plano: processa a fila de jobs (indexação de livros).
 * Execute com `npm run worker` (ou `npm run dev:all`, que sobe site + worker).
 */
import { prisma } from "../src/lib/db";
import { processBook } from "../src/lib/books";

const POLL_MS = 1500;
let running = true;

async function claim() {
  // pega o job mais antigo na fila de forma atômica
  const rows = await prisma.$queryRaw<{ id: string }[]>`
    UPDATE "Job" SET status = 'executando', "startedAt" = now(), attempts = attempts + 1
    WHERE id = (SELECT id FROM "Job" WHERE status = 'fila' ORDER BY "createdAt" LIMIT 1 FOR UPDATE SKIP LOCKED)
    RETURNING id`;
  return rows[0]?.id ?? null;
}

async function loop() {
  console.log("[worker] aguardando jobs…");
  // jobs presos em "executando" (worker reiniciado) voltam para a fila
  await prisma.job.updateMany({ where: { status: "executando" }, data: { status: "fila" } });
  while (running) {
    const id = await claim();
    if (!id) {
      await new Promise((r) => setTimeout(r, POLL_MS));
      continue;
    }
    const job = await prisma.job.findUniqueOrThrow({ where: { id } });
    try {
      if (job.type === "index_book") {
        const { bookId } = job.payload as { bookId: string };
        console.log(`[worker] indexando livro ${bookId}`);
        await processBook(bookId, (m) => console.log(`[worker] ${m}`));
      }
      await prisma.job.update({ where: { id }, data: { status: "concluido", finishedAt: new Date() } });
    } catch (e) {
      const msg = (e as Error).message;
      console.error(`[worker] erro no job ${id}:`, msg);
      await prisma.job.update({ where: { id }, data: { status: "erro", error: msg, finishedAt: new Date() } });
      if (job.type === "index_book") {
        const { bookId } = job.payload as { bookId: string };
        await prisma.book.updateMany({ where: { id: bookId }, data: { status: "erro", error: `Falha no processamento: ${msg}` } });
      }
    }
  }
}

process.on("SIGINT", () => { running = false; process.exit(0); });
process.on("SIGTERM", () => { running = false; process.exit(0); });
loop();
