// Utilitários dos testes de interface (Playwright, navegador real).
import { createRequire } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

// Playwright pode estar instalado globalmente (NODE_PATH) ou no projeto
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

export const BASE = process.env.E2E_BASE ?? "http://localhost:3000";
export const OUT = path.resolve("e2e/out");
export const ASSETS = path.resolve("demo-assets");
mkdirSync(OUT, { recursive: true });

export const results = [];
export function ok(name, detail = "") { results.push({ name, ok: true, detail }); console.log(`  ✔ ${name}${detail ? " — " + detail : ""}`); }
export function fail(name, detail = "") { results.push({ name, ok: false, detail }); console.log(`  ✘ ${name}${detail ? " — " + detail : ""}`); }
export function check(cond, name, detail = "") { (cond ? ok : fail)(name, detail); return cond; }
export function saveResults(file) { writeFileSync(path.join(OUT, file), JSON.stringify(results, null, 2)); }

export async function browser() {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1360, height: 900 }, acceptDownloads: true, locale: "pt-BR" });
  return { b, ctx };
}
export async function shot(page, name) { await page.screenshot({ path: path.join(OUT, `${name}.png`), fullPage: true }); }

export async function register(page, email, name = "Mesa E2E") {
  await page.goto(`${BASE}/entrar`);
  await page.getByRole("button", { name: /Criar uma conta|Não tem conta|cadastr/i }).click();
  await page.getByLabel("Nome").fill(name);
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill("senha-e2e-123");
  await page.getByRole("button", { name: "Criar conta" }).click();
  await page.waitForURL(/\/fichas/);
}

/** Baixa um recurso usando os cookies da sessão do navegador. */
export async function fetchBytes(ctx, url) {
  const r = await ctx.request.get(url.startsWith("http") ? url : BASE + url);
  return { status: r.status(), headers: r.headers(), body: await r.body() };
}

export async function waitFor(fn, { timeout = 60000, interval = 1000 } = {}) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) { const v = await fn(); if (v) return v; await new Promise((r) => setTimeout(r, interval)); }
  return null;
}
