import Link from "next/link";
import { notFound } from "next/navigation";
import { blockUserAction, changeStatusAction } from "@/app/actions/products";
import { Avatar } from "@/components/avatar";
import { ConfirmButton } from "@/components/confirm-button";
import { PageHeader } from "@/components/page-header";
import { PhotoGallery } from "@/components/photo-gallery";
import { ReportDialog } from "@/components/report-dialog";
import { SellerReviews } from "@/components/seller-reviews";
import { StartChatButton } from "@/components/start-chat-button";
import { Edit, MapPin, Shield } from "@/components/icons";
import { getCurrentUser } from "@/lib/auth";
import { money, shortDate, timeAgo } from "@/lib/format";
import { getProduct, getProductStatus, listReviews, sellerStats } from "@/lib/data";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const product = await getProduct(id);
  return { title: product ? product.title : "Item not found" };
}

export default async function ProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const product = await getProduct(id);
  if (!product) {
    const status = await getProductStatus(id);
    if (status === "sold") {
      return (
        <>
          <PageHeader title="Item sold" subtitle="This listing is no longer available." />
          <div className="mx-auto max-w-xl p-6">
            <div className="card p-10 text-center">
              <p className="text-lg font-bold">This item has been sold.</p>
              <p className="mt-2 text-[11px] text-muted">Thanks for looking. There are plenty of other items on the Marketplace.</p>
              <Link href="/" className="btn btn-primary mt-5">Back to Marketplace</Link>
            </div>
          </div>
        </>
      );
    }
    notFound();
  }
  const viewer = await getCurrentUser();
  const owner = Boolean(viewer && viewer.id === product.sellerId);
  const seller = product.seller;
  const [stats, reviews] = seller
    ? await Promise.all([sellerStats(seller.id), listReviews(seller.id)])
    : [null, []];

  return (
    <>
      <PageHeader title={product.title} subtitle={`${product.category} · Posted ${timeAgo(product.createdAt)}`}>
        <Link href="/" className="btn btn-ghost">← Marketplace</Link>
      </PageHeader>

      <div className="mx-auto grid max-w-5xl gap-6 p-4 md:p-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(280px,1fr)]">
        <PhotoGallery photos={product.photos} title={product.title} />

        <div className="space-y-4">
          <div className="card p-4">
            <div className="flex flex-wrap items-center gap-2 text-[10px] font-semibold">
              <span className="rounded-full bg-[var(--accent-soft)] px-2 py-1 text-accent">{product.condition}</span>
              <span className="rounded-full bg-[var(--app-surface-2)] px-2 py-1 text-muted">{product.status === "sold" ? "Sold" : "Available"}</span>
            </div>
            <p className="mt-3 text-2xl font-bold text-accent">{money(product.price)}</p>
            <h1 className="mt-2 text-xl font-bold leading-snug">{product.title}</h1>
            <p className="mt-2 flex items-center gap-1 text-[11px] text-muted"><MapPin className="h-3.5 w-3.5" /> {product.location}</p>
            <p className="mt-4 whitespace-pre-wrap text-xs leading-relaxed text-muted">{product.description}</p>
          </div>

          {seller && (
            <div className="card p-4">
              <div className="flex items-center gap-3">
                <Avatar name={seller.name} photoUrl={seller.photoUrl} size="md" online />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{seller.name}</p>
                  <p className="text-[11px] text-accent">@{seller.username}</p>
                  <p className="mt-0.5 text-[10px] text-muted">Joined {shortDate(seller.createdAt)} · {seller.itemCount ?? 0} {seller.itemCount === 1 ? "item" : "items"} posted</p>
                </div>
              </div>

              {stats && (
                <div className="mt-4">
                  <SellerReviews averageRating={stats.averageRating} reviewCount={stats.reviewCount} reviews={reviews} />
                </div>
              )}

              <div className="mt-4 space-y-2">
                {owner ? (
                  <>
                    <div className="form-ok text-center !text-[11px]">This is your item.</div>
                    <Link href={`/products/${product.id}/edit`} className="btn btn-ghost btn-block"><Edit className="h-4 w-4" /> Edit item</Link>
                    <form>
                      <input type="hidden" name="productId" value={product.id} />
                      <input type="hidden" name="status" value={product.status === "sold" ? "available" : "sold"} />
                      <button type="submit" formAction={changeStatusAction} className="btn btn-primary btn-block">
                        {product.status === "sold" ? "Mark as available" : "Mark as Sold"}
                      </button>
                    </form>
                  </>
                ) : (
                  <StartChatButton productId={product.id} loggedIn={Boolean(viewer)} />
                )}

                {!owner && viewer && (
                  <div className="pt-2">
                    <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-muted">Safety</p>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                      <ReportDialog targetType="product" targetId={product.id} label="Report item" />
                      <ReportDialog targetType="user" targetId={seller.id} label="Report seller" />
                      <form>
                        <input type="hidden" name="blockedId" value={seller.id} />
                        <ConfirmButton formAction={blockUserAction} message={`Block @${seller.username}? Their items will be hidden from your feed.`} className="text-[11px] text-muted hover:text-red-400">
                          Block seller
                        </ConfirmButton>
                      </form>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          <div className="flex items-start gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-2)] p-3 text-[11px] text-muted">
            <Shield className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
            <p>Meet in a public place and check the item before paying. Never send money to someone you have not met.</p>
          </div>
        </div>
      </div>
    </>
  );
}
