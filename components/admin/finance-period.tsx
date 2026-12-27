"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function FinancePeriod({ period, from, to }: { period: string; from: string; to: string }) {
  const router = useRouter();
  const [mode, setMode] = useState(period || "this_month");
  const [start, setStart] = useState(from || "");
  const [end, setEnd] = useState(to || "");

  function apply() {
    const params = new URLSearchParams({ period: mode });
    if (mode === "custom") {
      if (start) params.set("from", start);
      if (end) params.set("to", end);
    }
    router.push(`/admin/finance?${params.toString()}`);
  }

  return (
    <div className="card mt-4 p-4">
      <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-muted">Reporting period (EAT)</p>
      <div className="flex flex-wrap items-end gap-2">
        <label className="min-w-[140px]">
          <span className="label">Period</span>
          <select className="field" value={mode} onChange={(e) => setMode(e.target.value)}>
            <option value="this_month">This month</option>
            <option value="last_month">Last month</option>
            <option value="custom">Custom</option>
            <option value="all">All time</option>
          </select>
        </label>
        {mode === "custom" && (
          <>
            <label>
              <span className="label">From</span>
              <input type="date" className="field" value={start} onChange={(e) => setStart(e.target.value)} />
            </label>
            <label>
              <span className="label">To</span>
              <input type="date" className="field" value={end} onChange={(e) => setEnd(e.target.value)} />
            </label>
          </>
        )}
        <button type="button" onClick={apply} className="btn btn-ghost !py-2">Apply</button>
        <a
          href={`/api/admin/finance/report?${new URLSearchParams({ period: mode, ...(mode === "custom" ? { from: start, to: end } : {}) }).toString()}`}
          className="btn btn-primary !py-2"
        >
          Download PDF
        </a>
      </div>
    </div>
  );
}
