import { requireSupportAdmin } from "@/lib/admin";
import { moderateProductAction } from "@/app/actions/admin";
import { AdminActionForm } from "@/components/admin/action-form";
import { listProductsForAdmin } from "@/lib/admin";
import { money } from "@/lib/format";

export const metadata = { title: "Listings" };

export default async function AdminListings() {
  await requireSupportAdmin();
  const products = await listProductsForAdmin() as Array<any>;
  return (
    <div>
      <h1 className="text-2xl font-bold">Listings</h1>
      <p className="mt-1 text-[11px] text-muted">Hide, restore or remove listings. A reason is required and the owner is notified.</p>
      <div className="mt-4 space-y-3">
        {products.length === 0 && <p className="card p-6 text-center text-[11px] text-muted">No listings.</p>}
        {products.map((product) => (
          <div key={product.id} className="card flex flex-wrap items-center gap-4 p-4">
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold">{product.title}</p>
              <p className="text-[11px] text-accent">{money(product.price)} Â· {product.status}</p>
              {product.hidden && <p className="mt-1 text-[10px] text-red-400">Hidden{product.removedReason ? ` â€” ${product.removedReason}` : ""}</p>}
            </div>
            <div className="flex flex-wrap gap-2">
              <AdminActionForm action={moderateProductAction} label="Hide" confirmMessage="Hide this listing?">
                <input type="hidden" name="productId" value={product.id} />
                <input type="hidden" name="action" value="hide" />
                <input name="reason" className="field !py-1.5" placeholder="Reason" required />
              </AdminActionForm>
              <AdminActionForm action={moderateProductAction} label="Restore" confirmMessage="Restore this listing?">
                <input type="hidden" name="productId" value={product.id} />
                <input type="hidden" name="action" value="restore" />
              </AdminActionForm>
              <AdminActionForm action={moderateProductAction} label="Remove" className="btn btn-ghost !py-1.5 !text-[11px] !text-red-400" confirmMessage="Permanently remove this listing?">
                <input type="hidden" name="productId" value={product.id} />
                <input type="hidden" name="action" value="remove" />
                <input name="reason" className="field !py-1.5" placeholder="Reason" required />
              </AdminActionForm>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

