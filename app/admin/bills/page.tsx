import { BillsEditor } from "@/components/admin/bills-editor";
import { requireSuperAdmin } from "@/lib/admin";
import { getSystemBills } from "@/lib/bills";

export const metadata = { title: "System bills" };

export default async function BillsPage() {
  await requireSuperAdmin();
  const bills = await getSystemBills();
  return (
    <div>
      <h1 className="text-2xl font-bold">System bills</h1>
      <p className="mt-1 text-[11px] text-muted">
        Track what Msu Store must pay (hosting, database, domain, email). Set due dates to receive
        automatic notifications in your bell. Only the Super Admin can see or edit these.
      </p>
      <div className="card mt-4 p-5">
        <BillsEditor initial={bills} />
      </div>
    </div>
  );
}
