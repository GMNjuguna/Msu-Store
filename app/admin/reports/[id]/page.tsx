import { notFound } from "next/navigation";
import { logReportViewAction, updateReportAction } from "@/app/actions/admin";
import { AdminActionForm } from "@/components/admin/action-form";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Report detail" };

export default async function ReportDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: report } = await supabase.from("reports").select("*").eq("id", id).maybeSingle();
  if (!report) notFound();

  let messages: Array<{ id: string; sender_id: string; body: string; created_at: string }> = [];
  if (report.conversation_id && report.message_id) {
    const { data: context } = await supabase.from("messages")
      .select("id,sender_id,body,created_at")
      .eq("conversation_id", report.conversation_id)
      .order("created_at", { ascending: true });
    const all = context ?? [];
    const index = all.findIndex((message) => message.id === report.message_id);
    messages = all.slice(Math.max(0, index - 2), index + 3);
    await logReportViewAction(report.id, report.conversation_id);
  }

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-2xl font-bold capitalize">{report.type} report</h1>
      <div className="card mt-4 p-5">
        <p className="text-xs font-semibold">{report.reason}</p>
        <p className="mt-2 text-xs">{report.details || "No extra details."}</p>
        <p className="mt-2 text-[10px] text-muted">Status: {report.status}</p>
        {report.resolution_note && <p className="mt-2 text-[11px] text-muted">Note: {report.resolution_note}</p>}
      </div>

      {messages.length > 0 && (
        <div className="card mt-4 p-5">
          <h2 className="text-lg font-semibold">Reported conversation context</h2>
          <p className="mt-1 text-[10px] text-muted">Only messages around the reported one are shown. This view was recorded in the audit log.</p>
          <div className="mt-3 space-y-2">
            {messages.map((message) => (
              <div key={message.id} className={`rounded-lg p-2 text-[11px] ${message.id === report.message_id ? "border border-accent/50 bg-[var(--accent-soft)]" : "bg-[var(--app-surface-2)]"}`}>
                <span className="text-muted">{new Date(message.created_at).toLocaleString("en-GB")} · </span>{message.body || "(photo)"}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="card mt-4 p-5">
        <h2 className="text-lg font-semibold">Resolve</h2>
        <AdminActionForm action={updateReportAction} label="Save decision" confirmMessage="Save this report decision?">
          <input type="hidden" name="reportId" value={report.id} />
          <div>
            <label className="label" htmlFor="report-status">Status</label>
            <select id="report-status" name="status" className="field" defaultValue={report.status}>
              <option value="open">Open</option>
              <option value="reviewing">Reviewing</option>
              <option value="resolved">Resolved</option>
              <option value="dismissed">Dismissed</option>
            </select>
          </div>
          <textarea name="note" className="field" placeholder="Resolution note (required for resolved/dismissed)" defaultValue={report.resolution_note ?? ""} />
        </AdminActionForm>
      </div>
    </div>
  );
}
