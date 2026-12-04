"use client";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Notice } from "@/components/ui";

function LoginForm() {
  const sp = useSearchParams();
  const [mode, setMode] = useState<"entrar" | "cadastrar">("entrar");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErr("");
    setBusy(true);
    const fd = Object.fromEntries(new FormData(e.currentTarget));
    const res = await fetch(`/api/auth/${mode === "entrar" ? "login" : "register"}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(fd) });
    setBusy(false);
    if (!res.ok) return setErr((await res.json()).error ?? "Erro");
    const next = sp.get("next");
    location.href = next && next.startsWith("/") ? next : "/fichas";
  }
  return (
    <div className="mx-auto max-w-md px-4 py-10">
      <h1 className="h1">{mode === "entrar" ? "Entrar" : "Criar conta"}</h1>
      <form onSubmit={submit} className="card mt-4 space-y-4">
        {mode === "cadastrar" && (
          <div><label className="label" htmlFor="name">Nome</label><input id="name" name="name" className="input" required autoComplete="name" /></div>
        )}
        <div><label className="label" htmlFor="email">E-mail</label><input id="email" name="email" type="email" className="input" required autoComplete="email" /></div>
        <div><label className="label" htmlFor="password">Senha</label><input id="password" name="password" type="password" className="input" required minLength={mode === "cadastrar" ? 8 : 1} autoComplete={mode === "entrar" ? "current-password" : "new-password"} /></div>
        {err && <Notice kind="error">{err}</Notice>}
        <button className="btn-primary w-full" disabled={busy}>{busy ? "Aguarde…" : mode === "entrar" ? "Entrar" : "Criar conta"}</button>
      </form>
      <button type="button" className="btn-ghost mt-3 w-full" onClick={() => setMode(mode === "entrar" ? "cadastrar" : "entrar")}>
        {mode === "entrar" ? "Não tem conta? Criar conta" : "Já tem conta? Entrar"}
      </button>
    </div>
  );
}

export default function Page() {
  return <Suspense><LoginForm /></Suspense>;
}
