import { requireSuperAdmin } from "@/lib/admin";
import { LegalExportForm } from "@/components/admin/legal-export-form";

export const metadata = { title: "Legal exports" };

export default async function LegalExportPage() {
  await requireSuperAdmin();
  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="text-2xl font-bold">Lawful disclosure exports</h1>
      <p className="mt-1 text-[11px] leading-relaxed text-muted">
        Super Admin only. Use this solely to comply with a valid legal request (for example a Kenyan
        police case or court order). There is no general admin access to private conversations.
      </p>
      <LegalExportForm />
    </div>
  );
}
