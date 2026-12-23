import { requireSupportAdmin } from "@/lib/admin";
import { reviewVerificationAction } from "@/app/actions/admin";
import { AdminActionForm } from "@/components/admin/action-form";
import { listVerificationRequests } from "@/lib/admin";

export const metadata = { title: "Verification" };

export default async function VerificationPage() {
  await requireSupportAdmin();
  const requests = await listVerificationRequests();
  return (
    <div>
      <h1 className="text-2xl font-bold">Verification requests</h1>
      <p className="mt-1 text-[11px] text-muted">Campus email and vendor badge requests.</p>
      <div className="mt-4 space-y-3">
        {requests.length === 0 && <p className="card p-6 text-center text-[11px] text-muted">No requests.</p>}
        {requests.map((request) => (
          <div key={request.id} className="card p-4">
            <p className="text-xs font-semibold capitalize">{request.type} Â· {request.status}</p>
            <p className="mt-1 text-[11px] text-muted">{request.note || "No note"}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <AdminActionForm action={reviewVerificationAction} label="Approve" confirmMessage="Approve this request?">
                <input type="hidden" name="requestId" value={request.id} />
                <input type="hidden" name="approve" value="1" />
                <input name="note" className="field !py-1.5" placeholder="Review note" />
              </AdminActionForm>
              <AdminActionForm action={reviewVerificationAction} label="Reject" confirmMessage="Reject this request?">
                <input type="hidden" name="requestId" value={request.id} />
                <input name="note" className="field !py-1.5" placeholder="Review note" required />
              </AdminActionForm>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

