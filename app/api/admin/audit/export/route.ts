import { NextResponse } from "next/server";
import { listAuditLogs, requireSuperAdmin } from "@/lib/admin";

export const runtime = "nodejs";

function csvCell(value: unknown): string {
  const text = value == null ? "" : typeof value === "object" ? JSON.stringify(value) : String(value);
  return `"${text.replace(/"/g, '""')}"`;
}

export async function GET() {
  try {
    await requireSuperAdmin();
  } catch {
    return new Response("Not Found", { status: 404 });
  }
  const logs = await listAuditLogs();
  const header = ["id", "actor", "target", "action", "reason", "metadata", "created_at"];
  const lines = [header.join(","), ...logs.map((log) => [
    log.id, log.actor, log.target, log.action, log.reason, log.metadata, log.createdAt,
  ].map(csvCell).join(","))];
  return new NextResponse(lines.join("\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="msu-store-audit.csv"',
    },
  });
}
