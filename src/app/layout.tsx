import type { Metadata, Viewport } from "next";
import Link from "next/link";
import "./globals.css";
import { getUser } from "@/lib/auth";
import { LogoutButton } from "@/components/LogoutButton";
import { IconD20 } from "@/components/icons";

export const metadata: Metadata = { title: "Fichas RPG – D&D e Ordem Paranormal", description: "Monte, gere, edite, salve e imprima fichas de Dungeons & Dragons e Ordem Paranormal RPG." };
export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await getUser();
  return (
    <html lang="pt-BR">
      <body className="min-h-screen">
        <a href="#conteudo" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-superficie focus:p-2">Pular para o conteúdo</a>
        <header className="border-b-2 border-cobre-500 bg-verde-950 text-barra-texto print:hidden">
          <nav aria-label="Principal" className="mx-auto flex max-w-7xl flex-wrap items-center gap-1 px-3 py-2">
            <Link href="/" className="mr-3 flex items-center gap-2 font-[family-name:var(--font-display)] text-lg font-bold text-barra-texto">
              <IconD20 className="h-6 w-6 text-cobre-400" /> Fichas RPG
            </Link>
            <Link className="btn-ghost btn-sm text-barra-texto hover:bg-barra-hover" href="/criar">Criar ficha</Link>
            <Link className="btn-ghost btn-sm text-barra-texto hover:bg-barra-hover" href="/fichas">Minhas fichas</Link>
            <Link className="btn-ghost btn-sm text-barra-texto hover:bg-barra-hover" href="/biblioteca">Livros e modelos</Link>
            <Link className="btn-ghost btn-sm text-barra-texto hover:bg-barra-hover" href="/configuracoes">Configurações</Link>
            <span className="ml-auto flex items-center gap-2 text-sm">
              {user ? (
                <>
                  <span className="hidden sm:inline" aria-label="Usuário conectado">{user.name}</span>
                  <LogoutButton />
                </>
              ) : (
                <Link className="btn-ghost btn-sm text-barra-texto hover:bg-barra-hover" href="/entrar">Entrar</Link>
              )}
            </span>
          </nav>
        </header>
        <main id="conteudo">{children}</main>
      </body>
    </html>
  );
}
