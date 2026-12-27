import { randomBytes } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import QRCode from "qrcode";
import { jsPDF } from "jspdf";
import { requireFinanceAdmin, ROLE_LABELS } from "@/lib/admin";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

const RED: [number, number, number] = [200, 30, 30];
const DARK: [number, number, number] = [20, 20, 20];
const MUTED: [number, number, number] = [107, 107, 107];
const SOFT: [number, number, number] = [255, 245, 243];

type Period = "this_month" | "last_month" | "custom" | "all";
type Row = Record<string, any>;

const money = (value: number) => `KSh ${Math.round(value).toLocaleString("en-KE")}`;
const eatTime = (date: Date) =>
  `${new Intl.DateTimeFormat("en-KE", { timeZone: "Africa/Nairobi", dateStyle: "medium", timeStyle: "short" }).format(date)} EAT`;
const eatDate = (date: string | null | undefined) =>
  date ? new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Nairobi", day: "2-digit", month: "short", year: "numeric" }).format(new Date(date)) : "—";
const eatShort = (date: string | null | undefined) =>
  date ? new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Nairobi", day: "2-digit", month: "short", year: "2-digit" }).format(new Date(date)) : "—";
// Midnight EAT is 21:00 UTC the previous day.
const eatBoundary = (year: number, monthIndex: number, day = 1) =>
  new Date(Date.UTC(year, monthIndex, day, -3, 0, 0));

export async function GET(request: Request) {
  const viewer = await requireFinanceAdmin();
  const url = new URL(request.url);
  const period = (url.searchParams.get("period") || "this_month") as Period;
  const fromParam = url.searchParams.get("from") || "";
  const toParam = url.searchParams.get("to") || "";

  const now = new Date();
  let from: Date | null = null;
  let to: Date | null = now;
  let periodLabel = "All time";

  if (period === "this_month") {
    from = eatBoundary(now.getUTCFullYear(), now.getUTCMonth());
    periodLabel = `This month (${eatDate(from.toISOString())} – ${eatDate(now.toISOString())})`;
  } else if (period === "last_month") {
    from = eatBoundary(now.getUTCFullYear(), now.getUTCMonth() - 1);
    to = eatBoundary(now.getUTCFullYear(), now.getUTCMonth());
    periodLabel = `Last month (${eatDate(from.toISOString())} – ${eatDate(to.toISOString())})`;
  } else if (period === "custom" && /^\d{4}-\d{2}-\d{2}$/.test(fromParam)) {
    const [y, m, d] = fromParam.split("-").map(Number);
    from = eatBoundary(y, m - 1, d);
    if (/^\d{4}-\d{2}-\d{2}$/.test(toParam)) {
      const [ty, tm, td] = toParam.split("-").map(Number);
      to = new Date(eatBoundary(ty, tm - 1, td).getTime() + 86_400_000 - 1);
    } else {
      to = now;
    }
    periodLabel = `${eatDate(from.toISOString())} – ${eatDate(to.toISOString())}`;
  }

  const supabase = await createClient();
  let productsQuery = supabase.from("products").select("id,title,category,price,status,created_at,updated_at,sold_at,seller_id");
  let productsRes = await productsQuery;
  // Fallback until migration 0023 has been applied.
  if (productsRes.error) {
    productsRes = await supabase.from("products").select("id,title,category,price,status,created_at,updated_at,seller_id");
  }
  const [profilesRes, namesRes, dealsRes] = await Promise.all([
    supabase.from("profiles").select("id,created_at"),
    supabase.from("public_profiles").select("id,name"),
    supabase.from("deals").select("product_id,agreed_price,completed_at").not("completed_at", "is", null),
  ]);

  const profiles = (profilesRes.data ?? []) as Row[];
  const products = (productsRes.data ?? []) as Row[];
  const names = new Map<string, string>((namesRes.data ?? []).map((r: Row) => [r.id, r.name]));
  const dealByProduct = new Map<string, Row>();
  for (const deal of (dealsRes.data ?? []) as Row[]) {
    const existing = dealByProduct.get(deal.product_id);
    if (!existing || (deal.completed_at || "") > (existing.completed_at || "")) dealByProduct.set(deal.product_id, deal);
  }

  const inWindow = (date: string | null | undefined, start: Date | null, end: Date | null) => {
    if (!date) return false;
    const ts = new Date(date).getTime();
    return (!start || ts >= start.getTime()) && (!end || ts <= end.getTime());
  };
  const soldDate = (p: Row) => p.sold_at || dealByProduct.get(p.id)?.completed_at || p.updated_at || null;
  const soldValue = (p: Row) => {
    const deal = dealByProduct.get(p.id);
    return deal ? Number(deal.agreed_price) : Number(p.price || 0);
  };
  const itemValue = (p: Row) => (p.status === "sold" ? soldValue(p) : Number(p.price || 0));

  // "As at" current-status summary (all rows, independent of period).
  const active = products.filter((p) => p.status === "available");
  const sold = products.filter((p) => p.status === "sold");
  const activeValue = active.reduce((sum, p) => sum + Number(p.price || 0), 0);
  const soldTotal = sold.reduce((sum, p) => sum + soldValue(p), 0);
  const averageAsking = active.length ? activeValue / active.length : 0;

  // Period listings table.
  const periodProducts = products
    .filter((p) => inWindow(p.created_at, from, to) || (p.status === "sold" && inWindow(soldDate(p), from, to)))
    .sort((a, b) => (b.created_at || "").localeCompare(a.created_at || ""));
  const periodTotalValue = periodProducts.reduce((sum, p) => sum + itemValue(p), 0);

  // Previous equal-length window.
  let prevFrom: Date | null = null;
  let prevTo: Date | null = null;
  if (from && to && period !== "all") {
    const length = to.getTime() - from.getTime();
    prevTo = new Date(from.getTime() - 1);
    prevFrom = new Date(prevTo.getTime() - length);
  }
  const prevMembers = profiles.filter((p) => inWindow(p.created_at, prevFrom, prevTo)).length;
  const prevListings = products.filter((p) => inWindow(p.created_at, prevFrom, prevTo));
  const prevSold = products.filter((p) => p.status === "sold" && inWindow(soldDate(p), prevFrom, prevTo)).length;
  const prevListedValue = prevListings.reduce((sum, p) => sum + Number(p.price || 0), 0);

  const ref = `MSU-FIN-${now.toISOString().slice(0, 10).replace(/-/g, "")}-${randomBytes(2).toString("hex").toUpperCase()}`;
  const qr = await QRCode.toDataURL(JSON.stringify({
    ref, generated: now.toISOString(), period: periodLabel, items: periodProducts.length,
    total: Math.round(periodTotalValue),
  }), { width: 240, margin: 1, color: { dark: "#141414", light: "#ffffff" } });

  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const pageW = 595, pageH = 842, margin = 40, contentW = 515;
  let y = 0;

  async function pageHeader() {
    doc.setFillColor(...RED);
    doc.rect(0, 0, pageW, 118, "F");
    try {
      const logo = await readFile(path.join(process.cwd(), "public", "icon-192.png"));
      doc.addImage(`data:image/png;base64,${logo.toString("base64")}`, "PNG", margin, 29, 58, 58);
    } catch { /* logo optional */ }
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(20);
    doc.text("Msu Store", margin + 70, 52);
    doc.setFontSize(10);
    doc.text("FINANCE & ACCOUNTS REPORT", margin + 70, 70);
    doc.setFontSize(8);
    doc.setFont("helvetica", "normal");
    doc.text(`Period: ${periodLabel}`, margin + 70, 86);
    doc.text(`Generated: ${eatTime(now)}`, margin + 70, 100);
    doc.addImage(qr, "PNG", pageW - margin - 68, 26, 68, 68);
    doc.setFontSize(7);
    doc.text(ref, pageW - margin, 108, { align: "right" });
    y = 140;
  }
  await pageHeader();

  doc.setTextColor(...DARK);
  doc.setFontSize(9);
  doc.text(`Generated by: ${viewer.name} (${ROLE_LABELS[viewer.role || "finance_admin"]})`, margin, y);
  y += 18;

  function section(title: string) {
    doc.setTextColor(...DARK);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.text(title, margin, y);
    y += 16;
  }
  function ensure(space: number) {
    if (y + space > pageH - 70) {
      doc.addPage();
      y = 50;
      doc.setFillColor(...RED);
      doc.rect(0, 0, pageW, 8, "F");
    }
  }
  function line(label: string, value: string) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(...MUTED);
    doc.text(label, margin, y);
    doc.setTextColor(...DARK);
    doc.setFont("helvetica", "bold");
    doc.text(value, pageW - margin, y, { align: "right" });
    y += 15;
  }

  section(`Summary (as at ${eatTime(now)})`);
  line("Total listings", String(products.length));
  line("Active listings", String(active.length));
  line("Sold listings", String(sold.length));
  line("Total asking value of active listings", money(activeValue));
  line("Total value of sold listings", money(soldTotal));
  line("Average asking price (active)", money(averageAsking));
  line("Registered members", String(profiles.length));
  doc.setFont("helvetica", "italic");
  doc.setFontSize(7);
  doc.setTextColor(...MUTED);
  doc.text("Sold values use agreed deal prices where a completed deal exists, otherwise the seller's asking price.", margin, y);
  y += 20;

  section(`Comparison with previous equal period (${prevFrom ? `${eatDate(prevFrom.toISOString())} – ${eatDate(prevTo!.toISOString())}` : "no comparable period"})`);
  if (prevFrom) {
    line("New members", String(prevMembers));
    line("New listings", String(prevListings.length));
    line("Items sold", String(prevSold));
    line("Listed value", money(prevListedValue));
  } else {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(...MUTED);
    doc.text("No data for this period", margin, y);
    y += 16;
  }
  y += 8;

  section("Value by category (selected period)");
  const catMap = new Map<string, { count: number; value: number }>();
  for (const p of periodProducts) {
    const entry = catMap.get(p.category) || { count: 0, value: 0 };
    entry.count += 1;
    entry.value += itemValue(p);
    catMap.set(p.category, entry);
  }
  const catRows = [...catMap.entries()].sort((a, b) => b[1].value - a[1].value);
  if (catRows.length === 0) {
    doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.setTextColor(...MUTED);
    doc.text("No data for this period", margin, y); y += 18;
  } else {
    doc.setFontSize(8); doc.setFont("helvetica", "bold"); doc.setTextColor(...MUTED);
    doc.text("CATEGORY", margin, y);
    doc.text("ITEMS", margin + 260, y, { align: "right" });
    doc.text("VALUE", margin + 370, y, { align: "right" });
    doc.text("%", pageW - margin, y, { align: "right" });
    y += 6;
    doc.setDrawColor(230, 230, 230); doc.line(margin, y, pageW - margin, y); y += 14;
    for (const [category, data] of catRows) {
      ensure(18);
      doc.setFont("helvetica", "normal"); doc.setTextColor(...DARK);
      doc.text(String(category).slice(0, 42), margin, y);
      doc.text(String(data.count), margin + 260, y, { align: "right" });
      doc.text(money(data.value), margin + 370, y, { align: "right" });
      doc.text(periodTotalValue ? `${((data.value / periodTotalValue) * 100).toFixed(1)}%` : "0.0%", pageW - margin, y, { align: "right" });
      y += 15;
    }
    doc.setDrawColor(...RED); doc.line(margin, y - 4, pageW - margin, y - 4);
    doc.setFont("helvetica", "bold"); doc.setTextColor(...RED);
    doc.text("TOTAL", margin, y + 9);
    doc.text(String(periodProducts.length), margin + 260, y + 9, { align: "right" });
    doc.text(money(periodTotalValue), margin + 370, y + 9, { align: "right" });
    doc.text("100.0%", pageW - margin, y + 9, { align: "right" });
    y += 28;
  }

  section("Listings (selected period)");
  const cols = [
    { label: "ID", x: 40, w: 44 },
    { label: "TITLE", x: 84, w: 100 },
    { label: "CATEGORY", x: 184, w: 68 },
    { label: "SELLER", x: 252, w: 68 },
    { label: "ASKING (KSh)", x: 320, w: 76 },
    { label: "STATUS", x: 396, w: 46 },
    { label: "POSTED", x: 442, w: 50 },
    { label: "SOLD", x: 492, w: 54 },
  ];
  function tableHeader() {
    doc.setFillColor(...SOFT);
    doc.rect(margin, y - 10, contentW, 18, "F");
    doc.setFont("helvetica", "bold"); doc.setFontSize(6.2); doc.setTextColor(...RED);
    for (const c of cols) doc.text(c.label, c.x, y + 2);
    y += 18;
  }
  if (periodProducts.length === 0) {
    doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.setTextColor(...MUTED);
    doc.text("No data for this period", margin, y); y += 18;
  } else {
    tableHeader();
    for (const p of periodProducts) {
      if (y > pageH - 70) {
        doc.addPage(); y = 50;
        doc.setFillColor(...RED); doc.rect(0, 0, pageW, 8, "F");
        section("Listings (continued)");
        tableHeader();
      }
      const cells = [
        String(p.id).slice(0, 8),
        String(p.title || "").slice(0, 26),
        String(p.category || "").slice(0, 15),
        String(names.get(p.seller_id) || "Member").slice(0, 16),
        money(itemValue(p)).replace("KSh ", ""),
        String(p.status || "").slice(0, 9),
        eatShort(p.created_at),
        p.status === "sold" ? eatShort(soldDate(p)) : "—",
      ];
      doc.setFont("helvetica", "normal"); doc.setFontSize(6.4); doc.setTextColor(...DARK);
      cells.forEach((cell, i) => doc.text(cell, cols[i].x, y));
      y += 15;
    }
    y += 8;
  }

  ensure(42);
  doc.setFillColor(...SOFT);
  doc.roundedRect(margin, y - 8, contentW, 34, 5, 5, "F");
  doc.setFont("helvetica", "bold"); doc.setFontSize(8); doc.setTextColor(...DARK);
  doc.text("Notes", margin + 10, y + 6);
  doc.setFont("helvetica", "normal"); doc.setFontSize(7.5);
  doc.text("Msu Store does not process payments. Listed values are sellers' asking prices and are not platform revenue.", margin + 10, y + 20);

  // Footer on every page
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setDrawColor(230, 230, 230);
    doc.line(margin, pageH - 48, pageW - margin, pageH - 48);
    doc.setFont("helvetica", "normal"); doc.setFontSize(8); doc.setTextColor(...MUTED);
    doc.text("Confidential", margin, pageH - 32);
    doc.text(`Page ${i} of ${totalPages}`, pageW - margin, pageH - 32, { align: "right" });
  }

  const pdf = Buffer.from(doc.output("arraybuffer"));
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="msu-store-finance-${period}-${new Date().toISOString().slice(0, 10)}.pdf"`,
    },
  });
}
