import Link from "next/link";
import { AdvertCarousel } from "@/components/advert-carousel";
import { PageHeader } from "@/components/page-header";
import { PostItemButton } from "@/components/post-item-button";
import { PostItemModal } from "@/components/post-item-modal";
import { ProductCard } from "@/components/product-card";
import { RefreshButton } from "@/components/refresh-button";
import { RetryButton } from "@/components/retry-button";
import { listActiveAdverts } from "@/lib/ads";
import { getCurrentUser } from "@/lib/auth";
import { CATEGORIES, CONDITIONS } from "@/lib/constants";
import { ttlMemo } from "@/lib/memo";
import { getCurrentSeason } from "@/lib/seasons";
import { blockedUserIds, listProducts } from "@/lib/data";
import { isConnectivityError, missingTables } from "@/lib/db-check";
import type { Condition, ProductStatus } from "@/lib/types";

type Search = {
  q?: string | string[];
  category?: string | string[];
  condition?: string | string[];
  min?: string | string[];
  max?: string | string[];
  page?: string | string[];
  welcome?: string | string[];
};

const one = (value: string | string[] | undefined) => (typeof value === "string" ? value.trim() : "");

export default async function MarketplacePage({ searchParams }: { searchParams: Promise<Search> }) {
  const params = await searchParams;
  const q = one(params.q).slice(0, 100);
  const category = one(params.category);
  const conditionRaw = one(params.condition);
  const condition = (CONDITIONS as readonly string[]).includes(conditionRaw) ? (conditionRaw as Condition) : undefined;
  const minRaw = Number(one(params.min));
  const maxRaw = Number(one(params.max));
  const minPrice = Number.isFinite(minRaw) && minRaw > 0 ? minRaw : undefined;
  const maxPrice = Number.isFinite(maxRaw) && maxRaw > 0 ? maxRaw : undefined;
  const page = Math.max(Number(one(params.page)) || 1, 1);
  const status: ProductStatus = "available";
  const hasFilters = Boolean(q || category || condition || minPrice || maxPrice);

  const query = () => {
    const search = new URLSearchParams();
    if (q) search.set("q", q);
    if (category) search.set("category", category);
    if (condition) search.set("condition", condition);
    if (minPrice) search.set("min", String(minPrice));
    if (maxPrice) search.set("max", String(maxPrice));
    search.set("page", String(page));
    return search.toString();
  };

  const [user, adverts, season] = await Promise.all([getCurrentUser(), listActiveAdverts(), getCurrentSeason()]);
  const seasonSlide = season ? [{
    id: `season-${season.theme}`,
    title: season.title || season.name,
    subtitle: season.message,
    buttonLabel: season.ctaLabel || "Explore deals",
    href: season.ctaHref || "/",
    imageUrl: null,
    gradient: season.theme,
    position: -1,
  }] : [];
  const carouselAdverts = [...seasonSlide, ...adverts];
  const hidden = user ? await blockedUserIds(user.id) : [];

  let products: Awaited<ReturnType<typeof listProducts>>["products"] = [];
  let total = 0;
  let hasMore = false;
  let loadError = "";
  let devMissing: string[] = [];
  try {
    const filters = {
      q: q || undefined,
      category: category || undefined,
      condition,
      minPrice,
      maxPrice,
      status,
      hiddenSellerIds: hidden,
      page,
      pageSize: 12,
    };
    // Guests browsing the public feed get a short-lived cache so repeat
    // visits and page-back navigation feel instant. Mutations clear it.
    const cacheable = !user && !hasFilters && !hidden.length && page === 1;
    const result = cacheable
      ? await ttlMemo("feed:public:1", 15_000, () => listProducts(filters))
      : await listProducts(filters);
    products = result.products;
    total = result.total;
    hasMore = result.hasMore;
  } catch (error) {
    const message = (error as Error).message || "";
    console.error("[msu-store] marketplace load failed", message);
    if (isConnectivityError(message)) {
      loadError = "network";
    } else {
      loadError = "load";
      if (process.env.NODE_ENV === "development") {
        try { devMissing = await missingTables(); } catch { /* ignore secondary failure */ }
      }
    }
  }

  return (
    <>
      <PageHeader
        title="Marketplace"
        subtitle={q.startsWith("@")
          ? `${total} ${total === 1 ? "item" : "items"} from ${q}`
          : `${total} ${total === 1 ? "item" : "items"} ${hasFilters ? "matching your filters" : "for sale around campus"}`}
      >
        <PostItemButton loggedIn={Boolean(user)} />
        <RefreshButton />
      </PageHeader>

      <div className="space-y-4 p-4 md:p-6">
        {one(params.welcome) === "1" && (
          <p className="form-ok">Welcome to Msu Store — your account is ready. Happy buying and selling!</p>
        )}
        {loadError && (
          <div className="card p-6 text-center">
            <p className="text-sm font-semibold">
              {loadError === "network"
                ? "Couldn't reach the server. Check your connection and try again."
                : "We couldn't load items. Please try again."}
            </p>
            {process.env.NODE_ENV === "development" && devMissing.length > 0 && (
              <div className="dev-note mt-3">
                <p className="font-semibold">Developer check — missing tables:</p>
                <p className="mt-1 break-words">{devMissing.join(", ")}</p>
                <p className="mt-1">Run the Supabase migrations and reload the schema cache (migrations now end with <code>notify pgrst, 'reload schema';</code>).</p>
              </div>
            )}
            <RetryButton />
          </div>
        )}

        <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
          <Link href={q ? `/?q=${encodeURIComponent(q)}` : "/"} className={`chip ${!category ? "!border-accent !text-accent" : ""}`}>All items</Link>
          {CATEGORIES.slice(0, 7).map((item) => {
            const search = new URLSearchParams();
            if (q) search.set("q", q);
            search.set("category", item);
            return (
              <Link key={item} href={`/?${search.toString()}`} className={`chip ${category === item ? "!border-accent !text-accent" : ""}`}>
                {item}
              </Link>
            );
          })}
        </div>

        <AdvertCarousel adverts={carouselAdverts} />

        <form action="/" method="get" className="card flex flex-wrap items-end gap-2 p-3">
          <input type="hidden" name="q" value={q} />
          <div className="min-w-[140px] flex-1">
            <label className="label" htmlFor="filter-category">Category</label>
            <select id="filter-category" name="category" className="field" defaultValue={category}>
              <option value="">All categories</option>
              {CATEGORIES.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </div>
          <div className="min-w-[110px] flex-1">
            <label className="label" htmlFor="filter-condition">Condition</label>
            <select id="filter-condition" name="condition" className="field" defaultValue={condition ?? ""}>
              <option value="">New or used</option>
              {CONDITIONS.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </div>
          <div className="w-24">
            <label className="label" htmlFor="filter-min">Min KSh</label>
            <input id="filter-min" name="min" type="number" min="0" inputMode="numeric" className="field" placeholder="Any" defaultValue={one(params.min)} />
          </div>
          <div className="w-24">
            <label className="label" htmlFor="filter-max">Max KSh</label>
            <input id="filter-max" name="max" type="number" min="0" inputMode="numeric" className="field" placeholder="Any" defaultValue={one(params.max)} />
          </div>
          <button type="submit" className="btn btn-primary">Filter</button>
          {hasFilters && <Link href="/" className="btn btn-ghost">Clear</Link>}
        </form>

        {products.length === 0 && !loadError ? (
          <div className="card p-12 text-center">
            <p className="text-sm font-semibold">{q.startsWith("@") ? `No active posts found for ${q}.` : hasFilters ? "No items matched your filters." : "No items yet. Be the first to post something."}</p>
            <p className="mt-1 text-[11px] text-muted">{q.startsWith("@") ? "Check the exact @username — sellers can share theirs from any listing." : hasFilters ? "Try a different search or clear the filters." : "Once someone posts, their item will show up here."}</p>
            {hasFilters && <Link href="/" className="btn btn-ghost mt-4">Clear filters</Link>}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
              {products.map((product) => <ProductCard key={product.id} product={product} />)}
            </div>
            {hasMore && (
              <div className="flex justify-center pt-4">
                <Link href={`/?${query().replace(`page=${page}`, `page=${page + 1}`)}`} className="btn btn-ghost">
                  Load more
                </Link>
              </div>
            )}
          </>
        )}
      </div>
      <PostItemModal />
    </>
  );
}
