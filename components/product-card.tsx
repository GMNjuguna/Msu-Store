import Link from "next/link";
import { MapPin } from "@/components/icons";
import { money, timeAgo } from "@/lib/format";
import type { Product } from "@/lib/types";

export function ProductCard({ product }: { product: Product }) {
  const sold = product.status === "sold";
  const reserved = product.status === "reserved";
  return (
    <Link href={`/products/${product.id}`} className="card group block overflow-hidden transition-colors hover:border-accent/60">
      <div className="relative aspect-[4/3] overflow-hidden bg-[var(--app-surface-2)]">
        {product.photos[0] ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={product.photos[0]} alt={product.title} loading="lazy" decoding="async" className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]" />
        ) : (
          <div className="flex h-full items-center justify-center text-muted">No photo</div>
        )}
        <span className={`absolute left-2 top-2 rounded-full px-2 py-1 text-[10px] font-semibold ${sold ? "bg-white/90 text-black" : reserved ? "bg-accent text-white" : "bg-black/70 text-white"}`}>
          {sold ? "Sold" : reserved ? "Reserved" : product.condition}
        </span>
        {product.photos.length > 1 && (
          <span className="absolute right-2 top-2 rounded-full bg-black/70 px-2 py-1 text-[10px] text-white">+{product.photos.length - 1}</span>
        )}
      </div>
      <div className="p-3">
        <p className="text-sm font-bold text-accent">{money(product.price)}</p>
        <h3 className="mt-1 line-clamp-2 text-xs font-medium leading-snug">{product.title}</h3>
        {product.seller?.username && (
          <p className="mt-1 truncate text-[10px] text-muted">@{product.seller.username}</p>
        )}
        <div className="mt-2 flex items-center justify-between gap-2 text-[10px] text-muted">
          <span className="flex min-w-0 items-center gap-1"><MapPin className="h-3 w-3 shrink-0" /><span className="truncate">{product.location}</span></span>
          <span className="shrink-0">{timeAgo(product.createdAt)}</span>
        </div>
      </div>
    </Link>
  );
}
