"use client";

import { useState } from "react";

export function PhotoGallery({ photos, title }: { photos: string[]; title: string }) {
  const [active, setActive] = useState(0);
  if (!photos.length) return <div className="flex aspect-[4/3] items-center justify-center rounded-xl bg-[var(--app-surface-2)] text-xs text-muted">No photos</div>;
  return (
    <div>
      <div className="overflow-hidden rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-2)]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={photos[active]} alt={`${title} — photo ${active + 1}`} className="aspect-[4/3] w-full object-cover sm:aspect-[16/10]" />
      </div>
      {photos.length > 1 && (
        <div className="no-scrollbar mt-2 flex gap-2 overflow-x-auto pb-1">
          {photos.map((photo, i) => (
            <button key={`${photo}-${i}`} type="button" onClick={() => setActive(i)} aria-label={`Show photo ${i + 1}`} className={`h-14 w-14 shrink-0 overflow-hidden rounded-lg border-2 ${i === active ? "border-accent" : "border-transparent opacity-70"}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photo} alt="" className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
