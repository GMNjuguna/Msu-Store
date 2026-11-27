"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties } from "react";

type Theme = "christmas" | "valentines" | "easter" | "newyear" | "generic";
type Particle = {
  id: number;
  x: number;
  y: number;
  size: number;
  dx: number;
  dy: number;
  kind: "trail" | "burst";
};

const GLYPH: Record<Theme, string> = {
  christmas: "❄",
  valentines: "♥",
  easter: "✿",
  newyear: "✦",
  generic: "✦",
};

const AMBIENT = Array.from({ length: 28 }, (_, i) => ({
  id: i,
  x: (i * 37) % 100,
  y: (i * 61) % 100,
  size: 10 + ((i * 7) % 16),
  delay: (i * 3) % 11,
  duration: 11 + ((i * 5) % 10),
}));

/** Immersive, interactive festive layer: ambient particles, cursor trail,
 *  click bursts and a one-per-session greeting. CSS-only motion where possible. */
export function FestiveExperience({
  theme, title, message, ctaLabel, ctaHref,
}: {
  theme: Theme;
  title: string;
  message: string;
  ctaLabel: string;
  ctaHref: string;
}) {
  const [particles, setParticles] = useState<Particle[]>([]);
  const [greeting, setGreeting] = useState(false);
  const nextId = useRef(0);

  useEffect(() => {
    const key = `msu-store-festive-${theme}`;
    try {
      if (!sessionStorage.getItem(key)) {
        setGreeting(true);
        sessionStorage.setItem(key, "1");
      }
    } catch {
      setGreeting(true);
    }
    const timer = window.setTimeout(() => setGreeting(false), 7000);
    return () => window.clearTimeout(timer);
  }, [theme]);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let lastMove = 0;

    function spawn(x: number, y: number, count: number, kind: Particle["kind"]) {
      setParticles((current) => {
        const next = [...current];
        for (let i = 0; i < count; i++) {
          next.push({
            id: ++nextId.current,
            x,
            y,
            size: kind === "burst" ? 10 + Math.random() * 12 : 12 + Math.random() * 10,
            dx: kind === "burst" ? (Math.random() - 0.5) * 260 : (Math.random() - 0.5) * 40,
            dy: kind === "burst" ? (Math.random() - 0.5) * 260 : -50 - Math.random() * 40,
            kind,
          });
        }
        return next.slice(-70);
      });
    }

    function onMove(event: PointerEvent) {
      if (event.pointerType !== "mouse") return;
      if (Date.now() - lastMove < 110) return;
      lastMove = Date.now();
      spawn(event.clientX, event.clientY, 1, "trail");
    }
    function onClick(event: MouseEvent) {
      spawn(event.clientX, event.clientY, 7, "burst");
    }

    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("click", onClick, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("click", onClick);
    };
  }, []);

  const glyph = GLYPH[theme];

  return (
    <>
      <div className={`festive-layer festive-${theme}`} aria-hidden>
        <div className="festive-glow" />
        {AMBIENT.map((item) => (
          <span
            key={item.id}
            className="festive-ambient"
            style={{
              left: `${item.x}%`,
              top: `${item.y}%`,
              fontSize: item.size,
              animationDelay: `${item.delay}s`,
              animationDuration: `${item.duration}s`,
            }}
          >
            {glyph}
          </span>
        ))}
      </div>

      <div className="festive-particles" aria-hidden>
        {particles.map((item) => (
          <span
            key={item.id}
            className={`festive-particle festive-${item.kind}`}
            style={{
              left: item.x,
              top: item.y,
              fontSize: item.size,
              "--dx": `${item.dx}px`,
              "--dy": `${item.dy}px`,
            } as CSSProperties}
            onAnimationEnd={() => setParticles((current) => current.filter((p) => p.id !== item.id))}
          >
            {glyph}
          </span>
        ))}
      </div>

      {greeting && (
        <div className={`festive-greeting festive-${theme}`} role="status">
          <button type="button" className="festive-close" onClick={() => setGreeting(false)} aria-label="Close greeting">×</button>
          <p className="text-2xl" aria-hidden>{theme === "christmas" ? "🎄" : theme === "valentines" ? "💝" : theme === "newyear" ? "🎉" : theme === "easter" ? "🐣" : "✨"}</p>
          <p className="mt-1 text-sm font-extrabold">{title || "Happy holidays!"}</p>
          {message && <p className="mt-1 text-[11px] opacity-90">{message}</p>}
          <Link href={ctaHref || "/"} className="mt-3 inline-block rounded-full bg-white/95 px-4 py-1.5 text-[11px] font-bold text-[#141414]" onClick={() => setGreeting(false)}>
            {ctaLabel || "Explore deals"}
          </Link>
        </div>
      )}
    </>
  );
}
