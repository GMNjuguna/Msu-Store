import { requireSupportAdmin } from "@/lib/admin";
import Link from "next/link";
import { replySupportAction } from "@/app/actions/admin";
import { AdminActionForm } from "@/components/admin/action-form";
import { listSupportTickets } from "@/lib/admin";

export const metadata = { title: "Support" };

export default async function SupportPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  await requireSupportAdmin();
  const { status = "all" } = await searchParams;
  const tickets = await listSupportTickets(status);
  return (
    <div>
      <h1 className="text-2xl font-bold">Support</h1>
      <p className="mt-1 text-[11px] text-muted">Messages from users who need help. Review and reply by email.</p>
      <div className="mt-4 flex flex-wrap gap-2">
        {["all", "new", "in_progress", "resolved"].map((item) => (
          <Link key={item} href={`/admin/support?status=${item}`} className={`chip ${status === item ? "!border-accent !text-accent" : ""}`}>{item}</Link>
        ))}
      </div>
      <div className="mt-4 space-y-3">
        {tickets.length === 0 && <p className="card p-6 text-center text-[11px] text-muted">No tickets here.</p>}
        {tickets.map((ticket) => (
          <div key={String(ticket.id)} className="card p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold">{String(ticket.reference)} Â· {String(ticket.topic)}</p>
              <span className="text-[10px] text-muted">{String(ticket.status)} Â· {new Date(String(ticket.created_at)).toLocaleDateString("en-GB")}</span>
            </div>
            <p className="mt-1 text-[11px] text-muted">{String(ticket.name)} Â· {String(ticket.email)}</p>
            <p className="mt-2 text-xs">{String(ticket.message)}</p>
            {Boolean(ticket.attachment) && (
              <div className="mt-2">
                {/support-attachments|\.(png|jpe?g|webp)(\?|$)/i.test(String(ticket.attachment)) ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={String(ticket.attachment)} alt="Support attachment" className="max-h-48 max-w-full rounded-lg border border-[var(--app-border)] object-contain" />
                ) : (
                  <a href={String(ticket.attachment)} target="_blank" rel="noopener noreferrer" className="text-[10px] text-accent underline">Open attachment</a>
                )}
              </div>
            )}
            <div className="mt-3">
              <AdminActionForm action={replySupportAction} label="Save reply" confirmMessage="Save this reply and status?">
                <input type="hidden" name="ticketId" value={String(ticket.id)} />
                <select name="status" className="field !py-1.5" defaultValue={String(ticket.status)}>
                  <option value="new">New</option>
                  <option value="in_progress">In progress</option>
                  <option value="resolved">Resolved</option>
                </select>
                <textarea name="reply" className="field !py-1.5" defaultValue={String(ticket.reply ?? "")} placeholder="Reply sent by email" />
                <textarea name="note" className="field !py-1.5" defaultValue={String(ticket.internal_note ?? "")} placeholder="Internal note (admins only)" />
              </AdminActionForm>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

