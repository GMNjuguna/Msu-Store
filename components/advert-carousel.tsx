"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "@/components/icons";
import type { Advert } from "@/lib/ads";

const GRADIENTS: Record<string, string> = {
  blue: "linear-gradient(115deg,#1d4ed8 0%,#2563eb 42%,#3b82f6 70%,#1e3a8a 100%)",
  red: "linear-gradient(115deg,#991b1b 0%,#dc2626 45%,#f87171 75%,#7f1d1d 100%)",
  valentines: "linear-gradient(115deg,#831843 0%,#be123c 40%,#f43f5e 72%,#4c0519 100%)",
  easter: "linear-gradient(115deg,#5b21b6 0%,#7c3aed 45%,#c084fc 75%,#4c1d95 100%)",
  newyear: "linear-gradient(115deg,#713f12 0%,#a16207 45%,#facc15 75%,#422006 100%)",
  orange: "linear-gradient(115deg,#991b1b 0%,#dc2626 45%,#f87171 75%,#7f1d1d 100%)",
  purple: "linear-gradient(115deg,#6d28d9 0%,#7c3aed 45%,#a855f7 75%,#4c1d95 100%)",
  green: "linear-gradient(115deg,#047857 0%,#059669 45%,#34d399 75%,#064e3b 100%)",
  dark: "linear-gradient(115deg,#171717 0%,#262626 50%,#404040 100%)",
};

export function AdvertCarousel({ adverts }: { adverts: Advert[] }) {
  const [index, setIndex] = useState(0);
  const count = adverts.length;

  useEffect(() => {
    if (count < 2) return;
    const id = window.setInterval(() => setIndex((current) => (current + 1) % count), 6500);
    return () => window.clearInterval(id);
  }, [count]);

  if (!count) return null;

  const go = (step: number) => setIndex((current) => (current + step + count) % count);

  return (
    <section
      className="relative isolate overflow-hidden rounded-xl sm:rounded-2xl"
      aria-label="Featured offers"
    >
      <div className="relative aspect-[16/10] w-full sm:aspect-[5/2] lg:aspect-[7/2]">
        {adverts.map((ad, position) => {
          const active = position === index;
          const festive = ad.id.startsWith("season-");
          const glyph = ad.gradient === "christmas" ? "❄" : ad.gradient === "valentines" ? "♥" : ad.gradient === "easter" ? "✿" : ad.gradient === "newyear" ? "✦" : "✦";
          const background = ad.imageUrl
            ? `linear-gradient(90deg,rgba(10,20,60,.88),rgba(10,20,60,.35)),url("${ad.imageUrl}")`
            : GRADIENTS[ad.gradient] || GRADIENTS.blue;
          return (
            <div
              key={ad.id}
              aria-hidden={!active}
              className={`absolute inset-0 flex items-center bg-cover bg-center px-5 py-6 transition-opacity duration-500 sm:px-10 sm:py-8 ${active ? "opacity-100" : "pointer-events-none opacity-0"}`}
              style={{ background }}
            >
              {festive && (
                <div className="festive-slide-particles" aria-hidden>
                  {Array.from({ length: 22 }, (_, i) => (
                    <span
                      key={i}
                      style={{
                        left: `${(i * 43) % 100}%`,
                        top: `${(i * 29) % 100}%`,
                        fontSize: 9 + ((i * 7) % 15),
                        animationDelay: `${(i * 2) % 9}s`,
                        animationDuration: `${10 + ((i * 3) % 8)}s`,
                      }}
                    >
                      {glyph}
                    </span>
                  ))}
                </div>
              )}
              <div className="relative z-10 max-w-[82%] sm:max-w-[65%]">
                {festive && <p className="mb-1 text-[9px] font-bold uppercase tracking-[0.2em] text-white/75">Seasonal · Msu Store</p>}
                <p className={`font-extrabold leading-tight text-white drop-shadow ${festive ? "text-xl sm:text-3xl lg:text-4xl" : "text-base sm:text-2xl lg:text-3xl"}`}>
                  {ad.title}
                </p>
                {ad.subtitle && (
                  <p className={`mt-1 leading-snug text-white/90 ${festive ? "text-xs sm:text-base" : "text-[11px] sm:text-sm"}`}>{ad.subtitle}</p>
                )}
                <Link
                  href={ad.href}
                  tabIndex={active ? 0 : -1}
                  className="mt-3 inline-flex items-center rounded-full bg-white px-3 py-1.5 text-[11px] font-bold text-[#141414] shadow transition hover:bg-white/90 sm:mt-4 sm:px-4 sm:py-2 sm:text-xs"
                >
                  {ad.buttonLabel}
                </Link>
              </div>
              <div className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full bg-white/10 blur-2xl" aria-hidden />
            </div>
          );
        })}

        {count > 1 && (
          <>
            <button
              type="button"
              onClick={() => go(-1)}
              aria-label="Previous advert"
              className="absolute left-1 top-1/2 z-20 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full bg-black/25 text-white transition hover:bg-black/45 sm:left-3 sm:h-9 sm:w-9"
            >
              <ChevronLeft className="h-4 w-4 sm:h-5 sm:w-5" />
            </button>
            <button
              type="button"
              onClick={() => go(1)}
              aria-label="Next advert"
              className="absolute right-1 top-1/2 z-20 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full bg-black/25 text-white transition hover:bg-black/45 sm:right-3 sm:h-9 sm:w-9"
            >
              <ChevronRight className="h-4 w-4 sm:h-5 sm:w-5" />
            </button>
            <div className="absolute bottom-2 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1.5 sm:bottom-3">
              {adverts.map((ad, position) => (
                <button
                  key={ad.id}
                  type="button"
                  onClick={() => setIndex(position)}
                  aria-label={`Show advert ${position + 1}`}
                  aria-current={position === index}
                  className={`h-1.5 rounded-full transition-all ${position === index ? "w-5 bg-white" : "w-1.5 bg-white/55 hover:bg-white/80"}`}
                />
              ))}
            </div>
          </>
        )}
      </div>
    </section>
  );
}
