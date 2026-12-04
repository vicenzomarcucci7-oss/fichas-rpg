"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";

export function HomeAsk() {
  const [text, setText] = useState("");
  const router = useRouter();
  return (
    <form
      className="mt-6 flex flex-col gap-2 sm:flex-row"
      onSubmit={(e) => {
        e.preventDefault();
        router.push(`/criar${text.trim() ? `?pedido=${encodeURIComponent(text.trim())}` : ""}`);
      }}
    >
      <label htmlFor="pedido-home" className="sr-only">O que você quer criar?</label>
      <input id="pedido-home" className="input flex-1" value={text} onChange={(e) => setText(e.target.value)} placeholder="Ex.: um mago elfo nível 3 para jogar em D&D" />
      <button className="btn-primary" type="submit">Começar</button>
    </form>
  );
}
