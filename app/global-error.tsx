"use client";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body style={{ background: "#0f0f0f", color: "#fff", fontFamily: "system-ui, sans-serif", padding: 32 }}>
        <h1>Something went wrong</h1>
        <p style={{ opacity: 0.7 }}>{error.message || "Please try again."}</p>
        <button onClick={reset} style={{ background: "#C81E1E", color: "#fff", border: 0, borderRadius: 999, padding: "10px 18px", cursor: "pointer" }}>
          Try again
        </button>
      </body>
    </html>
  );
}
