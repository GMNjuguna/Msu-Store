import { readFile } from "node:fs/promises";
import path from "node:path";
import { jsPDF } from "jspdf";
import { requireFinanceAdmin } from "@/lib/admin";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

export async function GET() {
  await requireFinanceAdmin();
  const supabase = await createClient();
  const [profiles, products, reports, tickets, audit] = await Promise.all([
    supabase.from("profiles").select("id,created_at"),
    supabase.from("products").select("id,price,status,category,created_at"),
    supabase.from("reports").select("id,status"),
    supabase.from("support_tickets").select("id,status,topic"),
    supabase.from("audit_logs").select("id,action,created_at").order("created_at", { ascending: false }).limit(20),
  ]);

  const items = products.data ?? [];
  const totalListings = items.length;
  const active = items.filter((p) => p.status === "available").length;
  const sold = items.filter((p) => p.status === "sold").length;
  const grossListed = items.reduce((sum, p) => sum + Number(p.price || 0), 0);
  const byCategory = new Map<string, number>();
  for (const item of items) byCategory.set(item.category, (byCategory.get(item.category) ?? 0) + 1);

  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const RED: [number, number, number] = [200, 30, 30];
  const DARK: [number, number, number] = [20, 20, 20];
  const MUTED: [number, number, number] = [107, 107, 107];

  // Colourful header band with Msu Store logo
  doc.setFillColor(...RED);
  doc.rect(0, 0, 595, 120, "F");
  try {
    const logo = await readFile(path.join(process.cwd(), "public", "icon-192.png"));
    doc.addImage(`data:image/png;base64,${logo.toString("base64")}`, "PNG", 40, 30, 60, 60);
  } catch { /* logo optional */ }
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(22);
  doc.text("Msu Store", 112, 58);
  doc.setFontSize(10);
  doc.text("FINANCE & ACCOUNTS REPORT", 112, 76);
  doc.setFontSize(8);
  doc.text(`Generated ${new Date().toLocaleString("en-GB")}`, 112, 94);

  let y = 155;
  doc.setTextColor(...DARK);
  doc.setFontSize(14);
  doc.text("Summary", 40, y);
  y += 18;

  const cards: Array<[string, string]> = [
    ["Registered members", String(profiles.data?.length ?? 0)],
    ["Total listings", String(totalListings)],
    ["Active / Sold", `${active} / ${sold}`],
    ["Gross listed value (KSh)", grossListed.toLocaleString("en-KE")],
    ["Open reports", String((reports.data ?? []).filter((r) => r.status === "open").length)],
    ["Support tickets", String(tickets.data?.length ?? 0)],
  ];
  cards.forEach(([label, value], index) => {
    const col = index % 2;
    const row = Math.floor(index / 2);
    const x = 40 + col * 260;
    const cy = y + row * 58;
    doc.setFillColor(255, 245, 243);
    doc.setDrawColor(240, 200, 200);
    doc.roundedRect(x, cy, 245, 46, 6, 6, "FD");
    doc.setTextColor(...MUTED);
    doc.setFontSize(8);
    doc.text(label.toUpperCase(), x + 12, cy + 16);
    doc.setTextColor(...RED);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(14);
    doc.text(value, x + 12, cy + 36);
    doc.setFont("helvetica", "normal");
  });
  y += 58 * 3 + 24;

  doc.setTextColor(...DARK);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.text("Listings by category", 40, y);
  y += 16;
  doc.setFontSize(9);
  for (const [category, count] of [...byCategory.entries()].sort((a, b) => b[1] - a[1])) {
    doc.setFont("helvetica", "normal");
    doc.setTextColor(...DARK);
    doc.text(category, 40, y);
    doc.setTextColor(...RED);
    doc.setFont("helvetica", "bold");
    doc.text(String(count), 520, y, { align: "right" });
    y += 16;
  }
  y += 12;

  doc.setTextColor(...DARK);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.text("Recent audit activity", 40, y);
  y += 16;
  doc.setFontSize(8);
  for (const row of (audit.data ?? []).slice(0, 12)) {
    doc.setFont("helvetica", "normal");
    doc.setTextColor(...MUTED);
    doc.text(`${row.created_at?.slice(0, 16) ?? ""}  ${row.action}`, 40, y);
    y += 13;
  }

  doc.setDrawColor(230, 230, 230);
  doc.line(40, 800, 555, 800);
  doc.setFontSize(8);
  doc.setTextColor(...MUTED);
  doc.text("Confidential — Msu Store finance record. No payments are collected by this report.", 40, 816);

  const pdf = Buffer.from(doc.output("arraybuffer"));
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="msu-store-finance-${new Date().toISOString().slice(0, 10)}.pdf"`,
    },
  });
}
