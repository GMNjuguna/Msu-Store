import Link from "next/link";
import { changeStatusAction, deleteProductAction } from "@/app/actions/products";
import { ConfirmButton } from "@/components/confirm-button";
import { PageHeader } from "@/components/page-header";
import { PostItemButton } from "@/components/post-item-button";
import { PostItemModal } from "@/components/post-item-modal";
import { Edit, Trash } from "@/components/icons";
import { requireUser } from "@/lib/auth";
import { money } from "@/lib/format";
import { listProducts } from "@/lib/data";

export const metadata = { title: "My Listings" };

export default async function MyListingsPage() {
  const user = await requireUser("/my-listings");
  const products = (await listProducts({ sellerId: user.id, pageSize: 48 })).products;
  const sold = products.filter((p) => p.status === "sold").length;

  return (
    <>
      <PageHeader title="My Listings" subtitle={`${products.length - sold} available · ${sold} sold`}>
        <PostItemButton loggedIn />
      </PageHeader>
      <div className="p-4 md:p-6">
        {products.length === 0 ? (
          <div className="card p-12 text-center">
            <p className="text-sm font-semibold">No items yet. Be the first to post something.</p>
            <Link href="/?post=1" className="btn btn-primary mt-4">+ Post Item</Link>
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {products.map((product) => {
              const daysLeft = product.expiresAt
                ? Math.max(0, Math.ceil((new Date(product.expiresAt).getTime() - Date.now()) / 86_400_000))
                : 31;
              return (
              <div key={product.id} className="card overflow-hidden">
                <Link href={`/products/${product.id}`} className="flex gap-3 p-3">
                  <div className="h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-[var(--app-surface-2)]">
                    {product.photos[0] && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={product.photos[0]} alt="" className="h-full w-full object-cover" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${product.status === "sold" ? "bg-[var(--app-surface-2)] text-muted" : "bg-[var(--accent-soft)] text-accent"}`}>
                        {product.status === "sold" ? "Sold" : "Available"}
                      </span>
                    </div>
                    <p className="mt-1 truncate text-xs font-semibold">{product.title}</p>
                    <p className="mt-0.5 text-xs font-bold text-accent">{money(product.price)}</p>
                    {product.status !== "sold" && (
                      <p className={`mt-1 text-[10px] font-semibold ${daysLeft <= 5 ? "text-red-400" : "text-muted"}`}>
                        {daysLeft} {daysLeft === 1 ? "day" : "days"} left · expires{" "}
                        {product.expiresAt ? new Date(product.expiresAt).toLocaleDateString("en-GB") : "in 31 days"}
                      </p>
                    )}
                  </div>
                </Link>
                <div className="flex flex-wrap gap-2 border-t border-[var(--app-border)] p-3">
                  <Link href={`/products/${product.id}/edit`} className="btn btn-ghost !px-3 !py-1.5"><Edit className="h-3.5 w-3.5" /> Edit</Link>
                  <form>
                    <input type="hidden" name="productId" value={product.id} />
                    <input type="hidden" name="status" value={product.status === "sold" ? "available" : "sold"} />
                    <button type="submit" formAction={changeStatusAction} className="btn btn-ghost !px-3 !py-1.5">
                      {product.status === "sold" ? "Mark available" : "Mark Sold"}
                    </button>
                  </form>
                  <form>
                    <input type="hidden" name="productId" value={product.id} />
                    <ConfirmButton formAction={deleteProductAction} message="Delete this item permanently?" className="btn btn-ghost !px-3 !py-1.5 !text-red-400">
                      <Trash className="h-3.5 w-3.5" /> Delete
                    </ConfirmButton>
                  </form>
                </div>
              </div>
              );
            })}
          </div>
        )}
      </div>
      <PostItemModal />
    </>
  );
}
