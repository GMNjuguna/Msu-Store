import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const OUT = join(process.cwd(), "public", "posters");
mkdirSync(OUT, { recursive: true });

const escape = (value) => String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const POSTERS = [
  {
    id: "01-campus-marketplace",
    spec: "1200 × 628 · Open Graph / Carousel",
    w: 1200, h: 628,
    bg: ["#C81E1E", "#7A0B1B"], accent: "#FFD166", ink: "#FFFFFF",
    eyebrow: "MASENO'S CAMPUS MARKETPLACE",
    title: ["Buy & sell", "around campus."],
    body: "Books, laptops, furniture, outfits and more — from students you actually know.",
    cta: "Explore Msu Store",
    motif: "cards",
  },
  {
    id: "02-post-in-60-seconds",
    spec: "1080 × 1080 · Square / Social",
    w: 1080, h: 1080,
    bg: ["#FF7A3D", "#E23E57"], accent: "#FFF3B0", ink: "#FFFFFF",
    eyebrow: "SELL WITHOUT THE HASSLE",
    title: ["Post an item", "in 60 seconds."],
    body: "Snap up to 5 photos, set your price, and go live in seconds.",
    cta: "+ Post an item",
    motif: "camera",
  },
  {
    id: "03-meet-safely",
    spec: "1080 × 1350 · Portrait / Story",
    w: 1080, h: 1350,
    bg: ["#0F766E", "#0B2545"], accent: "#5EEAD4", ink: "#FFFFFF",
    eyebrow: "SAFETY FIRST, ALWAYS",
    title: ["Meet in public", "campus spots."],
    body: "Chat first, agree on a meetup spot, check the item before you pay.",
    cta: "See meetup spots",
    motif: "shield",
  },
  {
    id: "04-verified-students",
    spec: "1600 × 500 · Wide Banner",
    w: 1600, h: 500,
    bg: ["#15803D", "#064E3B"], accent: "#FDE68A", ink: "#FFFFFF",
    eyebrow: "VERIFIED CAMPUS COMMUNITY",
    title: ["Real students.", "Real listings."],
    body: "Document-based verification keeps the marketplace trustworthy.",
    cta: "Verify your account",
    motif: "badge",
  },
  {
    id: "05-chat-and-offer",
    spec: "1080 × 1080 · Square / Social",
    w: 1080, h: 1080,
    bg: ["#7C3AED", "#DB2777"], accent: "#FDE047", ink: "#FFFFFF",
    eyebrow: "CHAT · OFFER · MEET",
    title: ["Make a deal", "in one chat."],
    body: "Message sellers, send offers, suggest a meetup and mark the deal done.",
    cta: "Open your inbox",
    motif: "chat",
  },
  {
    id: "06-campus-deals-drop",
    spec: "1080 × 1350 · Portrait / Story",
    w: 1080, h: 1350,
    bg: ["#DB2777", "#7E22CE"], accent: "#FDBA74", ink: "#FFFFFF",
    eyebrow: "FRESH DEALS EVERY DAY",
    title: ["Your next", "campus steal", "is here."],
    body: "Filter by price, category and condition. Save KSh, buy local.",
    cta: "Browse deals",
    motif: "tag",
  },
  {
    id: "07-install-the-app",
    spec: "1200 × 628 · Hero / Carousel",
    w: 1200, h: 628,
    bg: ["#2563EB", "#0F172A"], accent: "#A3E635", ink: "#FFFFFF",
    eyebrow: "INSTALL Msu Store",
    title: ["Your market,", "in your pocket."],
    body: "Add to your home screen for fast browsing and push alerts on new offers.",
    cta: "Install the app",
    motif: "phone",
  },
  {
    id: "08-semester-starter",
    spec: "1600 × 500 · Wide Banner",
    w: 1600, h: 500,
    bg: ["#F59E0B", "#EA580C"], accent: "#FEF08A", ink: "#FFFFFF",
    eyebrow: "SEMESTER STARTER KIT",
    title: ["Everything you", "need for term."],
    body: "Laptops, notes, calculators, hostel essentials — student-to-student.",
    cta: "Shop the marketplace",
    motif: "books",
  },
  {
    id: "09-real-reviews",
    spec: "1080 × 1080 · Square / Social",
    w: 1080, h: 1080,
    bg: ["#166534", "#0F3D2E"], accent: "#FBBF24", ink: "#FFFFFF",
    eyebrow: "TRUST BUILT BY COMRADES",
    title: ["Deals done right.", "Reviews that count."],
    body: "Complete a deal, leave a review, help the next student buy with confidence.",
    cta: "Start buying & selling",
    motif: "stars",
  },
  {
    id: "10-search-by-username",
    spec: "1080 × 1350 · Portrait / Story",
    w: 1080, h: 1350,
    bg: ["#9D174D", "#312E81"], accent: "#7DD3FC", ink: "#FFFFFF",
    eyebrow: "NEW · FIND ANY SELLER",
    title: ["Search a seller", "by @username."],
    body: "Love someone's items? Search their @username to see all their active posts.",
    cta: "Try @seller search",
    motif: "search",
  },
];

function motifSvg({ motif, accent, ink, pos }) {
  const { cx, cy, scale } = pos;
  const common = `transform="translate(${Math.round(cx)},${Math.round(cy)}) scale(${scale.toFixed(3)})" opacity="0.95"`;
  switch (motif) {
    case "cards":
      return `<g ${common}>
        <rect x="-180" y="-220" width="300" height="390" rx="28" fill="${ink}" opacity="0.16" transform="rotate(-8)"/>
        <rect x="-110" y="-190" width="300" height="390" rx="28" fill="${ink}" opacity="0.92" transform="rotate(4)"/>
        <rect x="-82" y="-160" width="244" height="190" rx="18" fill="${accent}"/>
        <rect x="-82" y="60" width="160" height="22" rx="11" fill="#1F2937" opacity="0.85"/>
        <rect x="-82" y="98" width="110" height="16" rx="8" fill="#6B7280"/>
        <circle cx="120" cy="-210" r="46" fill="${accent}"/>
      </g>`;
    case "camera":
      return `<g ${common}>
        <rect x="-210" y="-140" width="420" height="300" rx="44" fill="${ink}" opacity="0.94"/>
        <rect x="-150" y="-105" width="300" height="210" rx="26" fill="${accent}"/>
        <circle cx="0" cy="0" r="78" fill="${ink}" opacity="0.9"/>
        <circle cx="0" cy="0" r="50" fill="${accent}"/>
        <rect x="-60" y="-178" width="120" height="44" rx="16" fill="${ink}" opacity="0.9"/>
        <circle cx="150" cy="-118" r="24" fill="${accent}"/>
      </g>`;
    case "shield":
      return `<g ${common}>
        <path d="M0 -240 L190 -160 V20 C190 150 100 225 0 265 C-100 225 -190 150 -190 20 V-160 Z" fill="${ink}" opacity="0.16"/>
        <path d="M0 -205 L158 -136 V18 C158 126 82 190 0 226 C-82 190 -158 126 -158 18 V-136 Z" fill="${accent}"/>
        <path d="M-70 0 L-18 54 L82 -58" fill="none" stroke="#0B2545" stroke-width="34" stroke-linecap="round" stroke-linejoin="round"/>
      </g>`;
    case "badge":
      return `<g ${common}>
        <circle r="205" fill="${ink}" opacity="0.14"/>
        <circle r="155" fill="${accent}"/>
        <circle r="122" fill="none" stroke="#064E3B" stroke-width="10" stroke-dasharray="18 14"/>
        <path d="M-58 4 L-16 46 L68 -48" fill="none" stroke="#064E3B" stroke-width="28" stroke-linecap="round" stroke-linejoin="round"/>
      </g>`;
    case "chat":
      return `<g ${common}>
        <rect x="-220" y="-150" width="320" height="170" rx="34" fill="${ink}" opacity="0.18"/>
        <rect x="-190" y="-180" width="320" height="170" rx="34" fill="${ink}" opacity="0.95"/>
        <rect x="-150" y="-140" width="190" height="20" rx="10" fill="#6D28D9" opacity="0.4"/>
        <rect x="-150" y="-104" width="130" height="20" rx="10" fill="#6D28D9" opacity="0.4"/>
        <rect x="-40" y="20" width="280" height="160" rx="34" fill="${accent}"/>
        <rect x="0" y="65" width="190" height="20" rx="10" fill="#831843" opacity="0.55"/>
        <rect x="0" y="105" width="140" height="20" rx="10" fill="#831843" opacity="0.55"/>
        <circle cx="205" cy="-165" r="42" fill="${accent}"/>
      </g>`;
    case "tag":
      return `<g ${common}>
        <g transform="rotate(-14)">
          <path d="M-180 -90 L60 -200 L220 -40 L-20 100 Z" fill="${accent}"/>
          <path d="M-180 -90 L-240 -30 L-20 190 L40 130 Z" fill="${ink}" opacity="0.9"/>
          <circle cx="-150" cy="-40" r="24" fill="#7E22CE"/>
          <text x="-60" y="-30" font-size="58" font-weight="900" fill="#7E22CE" font-family="Arial,sans-serif">KSh</text>
        </g>
        <circle cx="185" cy="135" r="34" fill="${ink}" opacity="0.8"/>
      </g>`;
    case "phone":
      return `<g ${common}>
        <rect x="-145" y="-235" width="290" height="470" rx="48" fill="${ink}" opacity="0.96"/>
        <rect x="-122" y="-202" width="244" height="404" rx="32" fill="#0F172A"/>
        <rect x="-95" y="-160" width="190" height="110" rx="18" fill="${accent}"/>
        <rect x="-95" y="-25" width="190" height="26" rx="13" fill="${ink}" opacity="0.85"/>
        <rect x="-95" y="22" width="150" height="26" rx="13" fill="${ink}" opacity="0.45"/>
        <rect x="-95" y="80" width="190" height="62" rx="18" fill="${ink}" opacity="0.2"/>
        <rect x="-45" y="-222" width="90" height="12" rx="6" fill="#334155"/>
        <circle cx="165" cy="-195" r="46" fill="${accent}"/>
      </g>`;
    case "books":
      return `<g ${common}>
        <rect x="-210" y="-30" width="120" height="230" rx="16" fill="${accent}" transform="rotate(-10)"/>
        <rect x="-80" y="-90" width="120" height="290" rx="16" fill="${ink}" opacity="0.9" transform="rotate(2)"/>
        <rect x="55" y="-50" width="120" height="250" rx="16" fill="${accent}" opacity="0.75" transform="rotate(12)"/>
        <rect x="-185" y="40" width="70" height="14" rx="7" fill="#9A3412"/>
        <rect x="-55" y="20" width="70" height="14" rx="7" fill="#9A3412"/>
        <rect x="85" y="45" width="70" height="14" rx="7" fill="#9A3412"/>
      </g>`;
    case "stars":
      return `<g ${common}>
        <circle r="190" fill="${ink}" opacity="0.14"/>
        <path d="M0 -190 L48 -62 L185 -62 L75 20 L115 155 L0 72 L-115 155 L-75 20 L-185 -62 L-48 -62 Z" fill="${accent}"/>
        <circle cx="205" cy="-165" r="38" fill="${ink}" opacity="0.9"/>
        <circle cx="-215" cy="145" r="26" fill="${accent}"/>
      </g>`;
    case "search":
      return `<g ${common}>
        <rect x="-235" y="-95" width="470" height="190" rx="95" fill="${ink}" opacity="0.96"/>
        <circle cx="-145" cy="0" r="52" fill="none" stroke="#312E81" stroke-width="24"/>
        <line x1="-108" y1="37" x2="-75" y2="70" stroke="#312E81" stroke-width="24" stroke-linecap="round"/>
        <text x="-28" y="20" font-size="58" font-weight="800" fill="#312E81" font-family="Arial,sans-serif">@seller</text>
        <circle cx="190" cy="-160" r="36" fill="${accent}"/>
      </g>`;
    default:
      return "";
  }
}

function linesSvg(lines, x, y, size, ink, weight = 900, lineHeight = 1.08, opacity = 1) {
  return `<text x="${x}" y="${y}" fill="${ink}" opacity="${opacity}" font-family="'Plus Jakarta Sans','DejaVu Sans',Arial,sans-serif" font-size="${size}" font-weight="${weight}">` +
    lines.map((line, i) => `<tspan x="${x}" dy="${i === 0 ? 0 : Math.round(size * lineHeight)}">${escape(line)}</tspan>`).join("") +
    `</text>`;
}

function wrapText(text, maxChars) {
  const words = text.split(/\s+/);
  const lines = [];
  let current = "";
  for (const word of words) {
    if (!current) current = word;
    else if ((current + " " + word).length <= maxChars) current += " " + word;
    else { lines.push(current); current = word; }
  }
  if (current) lines.push(current);
  return lines;
}

function posterSvg(p) {
  const { w, h, bg, accent, ink, eyebrow, title, body, cta, spec, motif } = p;
  const wide = w / h >= 2.4;
  const hero = !wide && w > h;
  const left = wide ? 90 : Math.round(w * 0.075);
  const titleSize = wide ? 64 : hero ? 66 : h > w ? 88 : 72;
  const top = wide ? 190 : hero ? 190 : h > w ? Math.round(h * 0.26) : Math.round(h * 0.28);
  const bodySize = wide ? 24 : h > w ? 30 : 28;
  const textMaxWidth = wide ? w * 0.63 : hero ? w * 0.58 : w * 0.48;
  const bodyLines = wrapText(body, Math.floor(textMaxWidth / (bodySize * 0.52)));
  const bodyY = top + title.length * Math.round(titleSize * 1.08) + (wide ? 18 : hero ? 26 : 36);
  const bodyLineHeight = Math.round(bodySize * 1.42);
  const ctaY = bodyY + bodyLines.length * bodyLineHeight + (wide ? 14 : hero ? 22 : 30);
  const ctaSize = wide ? 22 : 27;
  const ctaWidth = Math.round(cta.length * ctaSize * 0.58 + 68);
  const eyebrowY = top - Math.round(titleSize * 0.92);
  const uid = p.id.replace(/[^a-z0-9]/g, "");
  const pos = wide
    ? { cx: w * 0.84, cy: h * 0.54, scale: Math.min(w, h) / 1150 }
    : hero
      ? { cx: w * 0.82, cy: h * 0.62, scale: Math.min(w, h) / 1080 }
      : { cx: w * 0.75, cy: h * 0.75, scale: Math.min(w, h) / (h > w ? 1150 : 1100) };

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="Msu Store — ${escape(title.join(" "))}">
  <defs>
    <linearGradient id="bg-${uid}" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${bg[0]}"/>
      <stop offset="100%" stop-color="${bg[1]}"/>
    </linearGradient>
    <radialGradient id="glow-${uid}" cx="85%" cy="20%" r="60%">
      <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.22"/>
      <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#bg-${uid})"/>
  <rect width="${w}" height="${h}" fill="url(#glow-${uid})"/>
  <circle cx="${Math.round(w * 0.92)}" cy="${Math.round(h * 0.08)}" r="${Math.round(Math.min(w, h) * 0.26)}" fill="${ink}" opacity="0.06"/>
  <circle cx="${Math.round(w * 0.06)}" cy="${Math.round(h * 0.94)}" r="${Math.round(Math.min(w, h) * 0.22)}" fill="${accent}" opacity="0.12"/>
  <g transform="translate(${left},${wide ? 38 : hero ? 36 : Math.round(h * 0.07)})">
    <rect width="46" height="46" rx="13" fill="${accent}"/>
    <path d="M11 33 V15 L23 26 L35 15 V33" fill="none" stroke="${bg[1]}" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>
    <text x="60" y="33" fill="${ink}" font-family="'Plus Jakarta Sans','DejaVu Sans',Arial,sans-serif" font-size="28" font-weight="900" letter-spacing="1">MSU STORE</text>
  </g>
  ${motifSvg({ motif, accent, ink, pos })}
  <text x="${left}" y="${eyebrowY}" fill="${accent}" font-family="Arial,sans-serif" font-size="${wide ? 19 : 22}" font-weight="800" letter-spacing="2.5">${escape(eyebrow)}</text>
  ${linesSvg(title, left, top, titleSize, ink)}
  ${linesSvg(bodyLines, left, bodyY, bodySize, ink, 500, 1.42, 0.9)}
  <rect x="${left}" y="${ctaY}" width="${ctaWidth}" height="${wide ? 56 : 72}" rx="36" fill="${accent}"/>
  <text x="${left + 34}" y="${ctaY + (wide ? 37 : 48)}" fill="${bg[1]}" font-family="'Plus Jakarta Sans','DejaVu Sans',Arial,sans-serif" font-size="${ctaSize}" font-weight="900">${escape(cta)}</text>
  <text x="${left}" y="${h - (wide ? 30 : 42)}" fill="${ink}" opacity="0.78" font-family="Arial,sans-serif" font-size="${wide ? 17 : 19}" font-weight="600">msu-store.vercel.app  ·  An online market for comrades</text>
  <text x="${w - left}" y="${h - (wide ? 30 : 42)}" text-anchor="end" fill="${ink}" opacity="0.58" font-family="Arial,sans-serif" font-size="${wide ? 14 : 16}">${escape(spec)}</text>
</svg>`;
}

for (const p of POSTERS) {
  writeFileSync(join(OUT, `${p.id}.svg`), posterSvg(p), "utf8");
}
writeFileSync(join(OUT, "specs.json"), JSON.stringify(POSTERS.map(({ id, spec, w, h, bg, accent, eyebrow, title, cta, motif }) => ({
  id, file: `${id}.png`, svg: `${id}.svg`, spec, width: w, height: h,
  palette: { background: bg, accent }, eyebrow, title, cta, motif,
})), null, 2) + "\n", "utf8");

const cards = POSTERS.map((p) => `<figure><img src="${p.id}.png" alt="${escape(p.title.join(" "))}"/><figcaption><strong>${escape(p.id)}</strong> — ${escape(p.spec)}</figcaption></figure>`).join("\n");
writeFileSync(join(OUT, "index.html"), `<!doctype html><html lang="en"><head><meta charset="utf-8"/><title>Msu Store — 10 Poster Specs</title><style>body{margin:0;padding:24px;background:#0f0f0f;color:#fff;font-family:Arial,sans-serif}h1{font-size:20px;margin:0 0 18px}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:20px}figure{margin:0;background:#1b1b1b;border:1px solid #333;border-radius:14px;overflow:hidden}img{display:block;width:100%;height:auto}figcaption{padding:10px 12px;font-size:12px;color:#bbb}</style></head><body><h1>Msu Store — 10 colorful promotional posters</h1><div class="grid">${cards}</div></body></html>`, "utf8");

console.log(`Generated ${POSTERS.length} SVG posters, specs.json and index.html in ${OUT}`);
