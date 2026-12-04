import { NextResponse, type NextRequest } from "next/server";

// Proteção de páginas: sem cookie de sessão, vai para o login. (A validação real acontece no servidor.)
const PROTECTED = ["/criar", "/fichas", "/biblioteca", "/modelos", "/livros"];

export function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  if (PROTECTED.some((p) => pathname === p || pathname.startsWith(p + "/")) && !req.cookies.get("fichas_sid")) {
    const url = req.nextUrl.clone();
    url.pathname = "/entrar";
    url.search = `?next=${encodeURIComponent(pathname + search)}`;
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = { matcher: ["/((?!api|_next|favicon.ico|pdf.worker.min.mjs).*)"] };
