// Gera o ícone do aplicativo (resources/icon.png e icon.ico) a partir do dado D20 usado no menu do site.
// Uso: node desktop/scripts/make-icon.mjs  (precisa do Playwright com Chromium)
import { createRequire } from "node:module";
import { writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const RES = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../resources");

const svg = (size) => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 256 256">
  <rect x="8" y="8" width="240" height="240" rx="48" fill="#0d0d0e" stroke="#d22b2b" stroke-width="10"/>
  <g transform="translate(28 28) scale(8.333)" fill="none" stroke="#ff6b6b" stroke-width="${size <= 32 ? 1.9 : 1.45}" stroke-linejoin="round" stroke-linecap="round">
    <path d="M12 2 21 7v10l-9 5-9-5V7z" fill="#8f1d1d" fill-opacity=".35"/><path d="M12 2 7 12l5 10 5-10z"/><path d="M3 7l4 5H3m18-5-4 5h4M7 12h10"/>
  </g></svg>`;

const b = await chromium.launch();
const page = await b.newPage();
const pngs = {};
for (const size of [16, 24, 32, 48, 64, 128, 256, 512]) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<html><body style="margin:0;background:transparent">${svg(size)}</body></html>`);
  pngs[size] = await page.screenshot({ omitBackground: true, clip: { x: 0, y: 0, width: size, height: size } });
}
await b.close();
writeFileSync(path.join(RES, "icon.png"), pngs[512]);

// ICO com imagens PNG embutidas (aceito pelo Windows Vista em diante)
const sizes = [16, 24, 32, 48, 64, 128, 256];
const header = Buffer.alloc(6);
header.writeUInt16LE(0, 0); header.writeUInt16LE(1, 2); header.writeUInt16LE(sizes.length, 4);
const dir = Buffer.alloc(16 * sizes.length);
let offset = 6 + dir.length;
sizes.forEach((s, i) => {
  const data = pngs[s];
  dir.writeUInt8(s === 256 ? 0 : s, i * 16); dir.writeUInt8(s === 256 ? 0 : s, i * 16 + 1);
  dir.writeUInt16LE(1, i * 16 + 4); dir.writeUInt16LE(32, i * 16 + 6);
  dir.writeUInt32LE(data.length, i * 16 + 8); dir.writeUInt32LE(offset, i * 16 + 12);
  offset += data.length;
});
writeFileSync(path.join(RES, "icon.ico"), Buffer.concat([header, dir, ...sizes.map((s) => pngs[s])]));
console.log("Ícones gerados em desktop/resources.");
