import { reviewIdentityAction } from "@/app/actions/verification";
import { AdminActionForm } from "@/components/admin/action-form";
import { requireSuperAdmin } from "@/lib/admin";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Identity checks" };

type Doc = {
  id: string; userId: string; legalName: string; idType: string; idNumber: string; idLast4: string;
  phone: string | null; studentId: string | null; kenyaId: string | null;
  documentPath: string; status: string; reviewNote: string; createdAt: string;
  username: string; name: string; phoneVerifiedAt: string | null;
};

export default async function KycPage() {
  await requireSuperAdmin();
  await requireSuperAdmin();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("list_identity_documents");
  const docs = ((error ? [] : (data ?? [])) as Doc[]);

  const withUrls = await Promise.all(docs.map(async (doc) => {
    const { data: signed } = await supabase.storage
      .from("kyc-documents")
      .createSignedUrl(doc.documentPath, 3600);
    return { ...doc, url: signed?.signedUrl || "" };
  }));

  return (
    <div>
      <h1 className="text-2xl font-bold">Identity checks</h1>
      <p className="mt-1 text-[11px] text-muted">
        Private ID documents submitted by users. To approve, type the full ID number exactly as it
        appears on the document â€” the system compares it with the hash of what the user entered
        before allowing approval. The user is notified in the app, by push and by email.
      </p>
      <div className="mt-4 space-y-3">
        {withUrls.length === 0 && <p className="card p-6 text-center text-[11px] text-muted">No submitted documents.</p>}
        {withUrls.map((doc) => (
          <div key={doc.id} className="card p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold">{doc.legalName} <span className="text-muted">@{doc.username}</span></p>
                <p className="mt-0.5 text-[10px] text-muted">
                  {doc.idType} Â· ID: <span className="font-mono font-semibold">{doc.idNumber || doc.idLast4}</span> Â· status: {doc.status}
                </p>
                <p className="mt-0.5 text-[10px] text-muted">
                  Phone: {doc.phone || "not given"} Â· Student ID: {doc.studentId || "not given"} Â· Kenyan ID: {doc.kenyaId || "not given"}
                </p>
              </div>
              <span className="text-[10px] text-muted">{new Date(doc.createdAt).toLocaleDateString("en-GB")}</span>
            </div>
            {doc.url && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={doc.url} alt="Submitted ID document" className="mt-3 max-h-56 max-w-full rounded-lg border border-[var(--app-border)] object-contain" />
            )}
            <div className="mt-3 flex flex-wrap gap-3">
              <AdminActionForm action={reviewIdentityAction} label="Approve" confirmMessage="Approve this identity document?">
                <input type="hidden" name="id" value={doc.id} />
                <input type="hidden" name="status" value="verified" />
                <input name="confirmedNumber" className="field !py-1.5" placeholder="Full ID number from document" required />
                <input name="note" className="field !py-1.5" placeholder="Review note (optional)" />
              </AdminActionForm>
              <AdminActionForm action={reviewIdentityAction} label="Reject" confirmMessage="Reject this document?" className="btn btn-ghost !py-1.5 !text-[11px] !text-red-400">
                <input type="hidden" name="id" value={doc.id} />
                <input type="hidden" name="status" value="rejected" />
                <input name="note" className="field !py-1.5" placeholder="Reason for rejection" required />
              </AdminActionForm>
            </div>
            {doc.reviewNote && <p className="mt-2 text-[10px] text-muted">Note: {doc.reviewNote}</p>}
          </div>
        ))}
      </div>
    </div>
  );
}

