import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePageUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { fileExists } from "@/lib/storage";
import { SystemBadge } from "@/components/ui";

export const metadata = { title: "Ver fonte – Fichas RPG" };

/** Visualizador de fonte: abre a página do PDF e diferencia posição no arquivo da numeração impressa. */
export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ pagina?: string }> }) {
  const { id } = await params;
  const user = await requirePageUser(`/livros/${id}`);
  const book = await prisma.book.findFirst({ where: { id, userId: user.id } });
  if (!book) notFound();
  const sp = await searchParams;
  const page = Math.max(1, Math.min(Number(sp.pagina ?? 1) || 1, book.pageCount || 1));
  const info = await prisma.bookPage.findUnique({ where: { bookId_pageIndex: { bookId: id, pageIndex: page } } });
  const exists = await fileExists(book.filePath);
  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <p className="text-sm"><Link href="/biblioteca" className="underline">← Livros e modelos</Link></p>
      <div className="mt-2 flex flex-wrap items-center gap-2"><SystemBadge system={book.system} /><h1 className="h1 text-2xl">{book.title}</h1></div>
      <div className="mt-3 grid gap-4 lg:grid-cols-[1fr_320px]">
        <div className="card p-0">
          {exists ? (
            <iframe title={`${book.title} – página ${page} do arquivo`} src={`/api/books/${id}/file#page=${page}`} className="h-[78vh] w-full rounded-xl" />
          ) : (
            <p className="p-6 text-red-800" role="alert">O arquivo deste livro não está mais no armazenamento. Reenvie o PDF em “Livros e modelos”.</p>
          )}
        </div>
        <aside className="space-y-3">
          <div className="card text-sm" data-testid="page-info">
            <p><strong>Página do arquivo:</strong> {page} de {book.pageCount}</p>
            <p><strong>Numeração impressa:</strong> {info?.printedLabel ?? "não identificada no PDF"}</p>
            <p><strong>Leitura:</strong> {info ? { texto: "texto do PDF", ocr: "reconhecimento de texto (OCR)", falha: "falhou" }[info.method] : "não indexada"}</p>
            {info?.reason && <p className="text-amber-900">{info.reason}</p>}
            <form className="mt-2 flex gap-2" action="">
              <label htmlFor="pg" className="sr-only">Ir para a página do arquivo</label>
              <input id="pg" name="pagina" type="number" min={1} max={book.pageCount || 1} defaultValue={page} className="input w-24" />
              <button className="btn-secondary">Ir</button>
            </form>
          </div>
          <details className="card text-sm" open>
            <summary className="font-semibold">Texto indexado desta página</summary>
            <p className="mt-2 whitespace-pre-wrap text-stone-700">{info?.text || "—"}</p>
          </details>
        </aside>
      </div>
    </div>
  );
}
