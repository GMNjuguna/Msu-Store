/**
 * Generates every raster icon from the SVG logo mark in components/logo.tsx.
 * No AI image tools and no source raster files — swap the SVG paths here or in
 * the component, then run: node scripts/generate-assets.mjs
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const OUT = path.resolve("public");
await mkdir(OUT, { recursive: true });

const GRADIENT = `
  <defs>
    <linearGradient id="red" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#A91616"/>
      <stop offset="100%" stop-color="#FF5252"/>
    </linearGradient>
  </defs>`;

const SYMBOL = `
  <path d="M8 13h4.2l3.4 16h18.6" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M16 18.5h21l-3.2 11.5H18.7Z" fill="#fff"/>
  <path d="M21 18.5v11.5M26 18.5v11.5M31 18.5v11.5M17.5 22.5h18" stroke="#C81E1E" stroke-opacity="0.75" stroke-width="1.5"/>
  <circle cx="21" cy="34.5" r="2.4" fill="#fff"/>
  <circle cx="32" cy="34.5" r="2.4" fill="#fff"/>`;

const markSvg = (size) => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 48 48">${GRADIENT}<rect x="1" y="1" width="46" height="46" rx="11" fill="url(#red)"/><rect x="3" y="3" width="42" height="42" rx="9" fill="none" stroke="#fff" stroke-opacity="0.22"/>${SYMBOL}</svg>`;

async function png(svg, size) {
  return sharp(Buffer.from(svg)).resize(size, size).png().toBuffer();
}

// SVG for modern browsers
await writeFile(path.join(OUT, "icon.svg"), markSvg(48), "utf8");

// PNG app icons
for (const [file, size] of [
  ["apple-touch-icon.png", 180],
  ["icon-192.png", 192],
  ["icon-512.png", 512],
]) {
  await writeFile(path.join(OUT, file), await png(markSvg(size), size));
}

// Maskable icon: full red background with extra safe-zone padding.
const maskable = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">${GRADIENT}<rect width="512" height="512" fill="url(#red)"/><g transform="translate(51 51) scale(8.5417)">${SYMBOL}</g></svg>`;
await writeFile(path.join(OUT, "icon-maskable-512.png"), await png(maskable, 512));

// favicon.ico with 16, 32 and 48 px PNG-compressed entries.
const sizes = [16, 32, 48];
const entries = [];
for (const size of sizes) entries.push({ size, data: await png(markSvg(size), size) });

function buildIco(entries) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(entries.length, 4);
  let offset = 6 + 16 * entries.length;
  const dirs = [];
  const data = [];
  for (const entry of entries) {
    const dir = Buffer.alloc(16);
    dir[0] = entry.size >= 256 ? 0 : entry.size;
    dir[1] = entry.size >= 256 ? 0 : entry.size;
    dir.writeUInt16LE(1, 4);
    dir.writeUInt16LE(32, 6);
    dir.writeUInt32LE(entry.data.length, 8);
    dir.writeUInt32LE(offset, 12);
    dirs.push(dir);
    data.push(entry.data);
    offset += entry.data.length;
  }
  return Buffer.concat([header, ...dirs, ...data]);
}
await writeFile(path.join(OUT, "favicon.ico"), buildIco(entries));

// Open Graph / Twitter share image: 1200 x 630.
const og = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  ${GRADIENT}
  <rect width="1200" height="630" fill="url(#red)"/>
  <g transform="translate(96 210)">
    <rect x="1" y="1" width="126" height="126" rx="30" fill="#fff" opacity="0.18"/>
    <g transform="scale(2.6)">${SYMBOL}</g>
  </g>
  <g transform="translate(284 318)">
    <text x="0" y="0" font-family="Arial, Helvetica, sans-serif" font-size="80" font-weight="bold" fill="#ffffff" letter-spacing="-3">Msu Store</text>
  </g>
  <g transform="translate(100 470)">
    <text x="0" y="0" font-family="Arial, Helvetica, sans-serif" font-size="44" fill="#ffffff" opacity="0.92">Buy and sell on campus</text>
  </g>
</svg>`;
await writeFile(path.join(OUT, "og.png"), await sharp(Buffer.from(og)).png().toBuffer());

console.log("Generated favicon.ico, icon.svg, apple-touch-icon.png, icon-192.png, icon-512.png, icon-maskable-512.png, og.png");
