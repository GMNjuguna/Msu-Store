"use client";

import { useRef } from "react";

export function OtpInput({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const refs = useRef<Array<HTMLInputElement | null>>([]);
  const digits = Array.from({ length: 6 }, (_, i) => value[i] ?? "");

  function update(index: number, raw: string) {
    const char = raw.replace(/\D/g, "").slice(-1);
    const next = [...digits];
    next[index] = char;
    onChange(next.join("").slice(0, 6));
    if (char && index < 5) refs.current[index + 1]?.focus();
  }

  return (
    <div className="flex justify-between gap-1.5 sm:gap-2">
      {digits.map((digit, index) => (
        <input
          key={index}
          ref={(element) => { refs.current[index] = element; }}
          value={digit}
          onChange={(event) => update(index, event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Backspace" && !digit && index > 0) {
              const next = [...digits];
              next[index - 1] = "";
              onChange(next.join(""));
              refs.current[index - 1]?.focus();
              event.preventDefault();
            }
            if (event.key === "ArrowLeft" && index > 0) refs.current[index - 1]?.focus();
            if (event.key === "ArrowRight" && index < 5) refs.current[index + 1]?.focus();
          }}
          onPaste={(event) => {
            const pasted = event.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
            if (!pasted) return;
            event.preventDefault();
            onChange(pasted.padEnd(6, "").slice(0, 6));
            refs.current[Math.min(pasted.length, 5)]?.focus();
          }}
          inputMode="numeric"
          autoComplete={index === 0 ? "one-time-code" : "off"}
          maxLength={1}
          aria-label={`Digit ${index + 1}`}
          className="field h-14 w-full min-w-0 !border-2 !px-0 text-center text-2xl font-bold sm:h-16 sm:text-3xl"
        />
      ))}
    </div>
  );
}
