"use client";
import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/fetcher";
import { Notice } from "./ui";

type State = { allowed: boolean; hasKey: boolean; keyHint: string; keySource: "app" | "env" | null; model: string; models: { id: string; label: string }[]; provider: string | null };

/** Cadastro da chave de IA. A chave vai direto para o servidor do app e nunca é mostrada de volta. */
export function AiSettingsForm() {
  const [st, setSt] = useState<State | null>(null);
  const [key, setKey] = useState("");
  const [model, setModel] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: "ok" | "error" | "info"; text: string } | null>(null);

  const load = () => apiFetch<State>("/api/settings/ai").then((s) => { setSt(s); setModel(s.model); });
  useEffect(() => { load().catch((e) => setMsg({ kind: "error", text: (e as Error).message })); }, []);

  async function save(body: Record<string, unknown>, okText: string) {
    setBusy(true); setMsg(null);
    try {
      await apiFetch("/api/settings/ai", { method: "PUT", json: body });
      setKey("");
      await load();
      setMsg({ kind: "ok", text: okText });
    } catch (e) { setMsg({ kind: "error", text: (e as Error).message }); }
    finally { setBusy(false); }
  }
  async function test() {
    setBusy(true); setMsg(null);
    try {
      const r = await apiFetch<{ ok: boolean; message: string }>("/api/settings/ai/test", { method: "POST" });
      setMsg({ kind: r.ok ? "ok" : "error", text: r.message });
    } catch (e) { setMsg({ kind: "error", text: (e as Error).message }); }
    finally { setBusy(false); }
  }

  if (!st) return <p className="text-stone-600">Carregando…</p>;
  return (
    <section className="card space-y-5" aria-labelledby="cfg-ia">
      <div>
        <h2 id="cfg-ia" className="h2">Inteligência artificial</h2>
        <p className="mt-1 text-stone-700">A IA é opcional. Ela sugere fichas e habilidades a partir de uma ideia; os cálculos continuam sendo feitos pelo app. Ela só é usada quando você clica num botão de IA.</p>
      </div>

      <p className="text-sm" data-testid="ai-key-status">
        {st.provider === "demo" ? "Modo demonstração ligado: as respostas são simuladas." :
          st.hasKey ? <>Chave cadastrada <strong>{st.keyHint}</strong>{st.keySource === "env" ? " (vem do arquivo .env do servidor)" : ""}.</> : "Nenhuma chave cadastrada."}
      </p>

      {!st.allowed ? (
        <Notice kind="info">Neste servidor, a chave é configurada pelo administrador no arquivo .env (ANTHROPIC_API_KEY). No aplicativo instalado ou rodando no seu computador, ela é cadastrada aqui.</Notice>
      ) : (
        <>
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (key.trim()) save({ apiKey: key.trim(), model }, "Chave salva. Agora clique em Testar a chave."); }}>
            <div>
              <label className="label" htmlFor="cfg-key">{st.hasKey ? "Trocar a chave" : "Chave da API da Anthropic"}</label>
              <input id="cfg-key" className="input font-mono" type="password" autoComplete="off" spellCheck={false} value={key} onChange={(e) => setKey(e.target.value)} placeholder="sk-ant-…" aria-describedby="cfg-key-ajuda" />
              <p id="cfg-key-ajuda" className="hint">Fica guardada só neste computador, na pasta de dados do app. Não é enviada para nenhum outro lugar além da Anthropic.</p>
            </div>
            <div>
              <label className="label" htmlFor="cfg-model">Modelo</label>
              <select id="cfg-model" className="input" value={model} onChange={(e) => { setModel(e.target.value); if (st.hasKey && !key) save({ model: e.target.value }, "Modelo atualizado."); }}>
                {st.models.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
              </select>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="submit" className="btn-primary" disabled={busy || !key.trim()}>Salvar chave</button>
              <button type="button" className="btn-secondary" disabled={busy || !st.hasKey} onClick={test}>Testar a chave</button>
              {st.keySource === "app" && <button type="button" className="btn-danger" disabled={busy} onClick={() => { if (window.confirm("Remover a chave deste computador? A IA fica desligada até você cadastrar outra.")) save({ removeKey: true }, "Chave removida."); }}>Remover chave</button>}
            </div>
          </form>
          {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}

          <details className="rounded-lg border border-stone-200 p-3">
            <summary className="cursor-pointer font-semibold">Como conseguir uma chave</summary>
            <ol className="mt-2 list-decimal space-y-1 pl-5 text-stone-700">
              <li>Acesse <strong>console.anthropic.com</strong> e crie uma conta (é diferente da conta do Claude.ai).</li>
              <li>Em <strong>Billing</strong>, adicione créditos. O uso é cobrado por pedido; sem créditos a chave não funciona.</li>
              <li>Em <strong>API Keys</strong>, clique em <strong>Create Key</strong>, dê um nome (ex.: Fichas RPG) e copie a chave.</li>
              <li>Cole aqui, clique em <strong>Salvar chave</strong> e depois em <strong>Testar a chave</strong>.</li>
            </ol>
            <p className="mt-2 text-sm text-stone-600">Trate a chave como uma senha: não mande por mensagem nem coloque em arquivos que você compartilha. O app tem um limite diário de pedidos de IA por usuário para controlar os gastos.</p>
          </details>
        </>
      )}
      {!st.allowed && msg && <Notice kind={msg.kind}>{msg.text}</Notice>}
    </section>
  );
}
