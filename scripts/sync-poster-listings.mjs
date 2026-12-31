/**
 * Pull the 3 newest available listings from Supabase and fill the real listing
 * cards in poster-1-red.html and poster-1-offwhite.html.
 *
 * Usage (the anon key is public by design; never pass the service-role key):
 *
 *   NEXT_PUBLIC_SUPABASE_URL=https://YOUR-PROJECT.supabase.co \
 *   NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR-ANON-KEY \
 *   node scripts/sync-poster-listings.mjs
 *
 * Only `available` listings with a photo are used. Missing cards stay labelled
 * as placeholders — no invented listings are ever shown.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

const url = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").replace(/\/+$/, "");
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
if (!url || !key) {
  console.error("Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY first.");
  process.exit(1);
}

const escape = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const money = (n) => `KSh ${Math.round(Number(n)).toLocaleString("en-KE")}`;

const res = await fetch(`${url}/rest/v1/products?select=id,title,price,status,product_images(image_url,position)&eq(status,available)&order=created_at.desc&limit=12`, {
  headers: { apikey: key, Authorization: `Bearer ${key}` },
});
if (!res.ok) throw new Error(`Supabase query failed: ${res.status} ${await res.text()}`);
const rows = await res.json();
const listings = rows
  .map((row) => {
    const images = Array.isArray(row.product_images) ? row.product_images.sort((a, b) => a.position - b.position) : [];
    return images.length ? { title: row.title, price: row.price, imageUrl: images[0].image_url } : null;
  })
  .filter(Boolean)
  .slice(0, 3);

const assetsDir = join(process.cwd(), "public", "posters", "assets");
await mkdir(assetsDir, { recursive: true });

for (let i = 0; i < listings.length; i += 1) {
  const item = listings[i];
  const ext = item.imageUrl.match(/\.(jpe?g|png|webp)(?:\?|$)/i)?.[1]?.toLowerCase() === "png"
    ? "png"
    : item.imageUrl.match(/\.(jpe?g|png|webp)(?:\?|$)/i)?.[1]?.toLowerCase() === "webp"
      ? "webp"
      : "jpg";
  const file = `listing-live-${i + 1}.${ext}`;
  const imageRes = await fetch(item.imageUrl);
  if (!imageRes.ok) throw new Error(`Image download failed: ${imageRes.status}`);
  await writeFile(join(assetsDir, file), Buffer.from(await imageRes.arrayBuffer()));
  item.localFile = file;
}

function cardMarkup(item, index, classes) {
  if (!item) {
    return `<div class="card placeholder ${classes}">
      <div class="photo">Real listing ${index + 1} — photo needed</div>
      <div class="info"><div class="price">Price</div><div class="name">Name — supply real listing</div></div>
    </div>`;
  }
  return `<div class="card real ${index === 1 ? "p2" : index === 2 ? "p3" : classes.trim()}">
      <img class="photo" src="../assets/${item.localFile}" alt="Real listing photo">
      <div class="info"><div class="price">${escape(money(item.price))}</div><div class="name">${escape(item.title)}</div></div>
    </div>`;
}

const htmlFiles = [
  join(process.cwd(), "public", "posters", "editorial", "poster-1-red.html"),
  join(process.cwd(), "public", "posters", "editorial", "poster-1-offwhite.html"),
];

for (const file of htmlFiles) {
  let html = await readFile(file, "utf8");
  // Replace the three card divs between the phone and CTA block.
  const cardIdx = html.indexOf('<div class="card');
  const ctaIdx = html.indexOf('<div class="cta-block">');
  if (cardIdx < 0 || ctaIdx < 0 || ctaIdx < cardIdx) throw new Error(`Could not find card block in ${file}`);
  const start = html.lastIndexOf("\n", cardIdx) + 1;
  const end = html.lastIndexOf("\n", ctaIdx) + 1;
  const replacement = [
    cardMarkup(listings[0], 0, ""),
    cardMarkup(listings[1], 1, "p2"),
    cardMarkup(listings[2], 2, "p3"),
  ].join("\n");
  html = html.slice(0, start) + replacement + "\n" + html.slice(end);
  await writeFile(file, html, "utf8");
}

console.log(`Synced ${listings.length} real listing(s) into ${htmlFiles.length} posters:`);
for (const item of listings) console.log(` - ${item.title} — ${money(item.price)} (${item.localFile})`);
