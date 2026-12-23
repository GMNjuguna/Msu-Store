"use client";

import { useState, type FormEvent } from "react";
import { saveSystemBillsAction } from "@/app/actions/admin";
import type { SystemBill } from "@/lib/types";

export function BillsEditor({ initial }: { initial: SystemBill[] }) {
  const [bills, setBills] = useState<SystemBill[]>(initial);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  function update(id: string, patch: Partial<SystemBill>) {
    setBills((current) => current.map((bill) => (bill.id === id ? { ...bill, ...patch } : bill)));
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      await saveSystemBillsAction(bills);
      setMessage("Saved.");
    } catch (error) {
      setMessage((error as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="space-y-3">
      {bills.map((bill) => (
        <div key={bill.id} className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-2)] p-3">
          <div className="grid gap-2 sm:grid-cols-3">
            <label className="block sm:col-span-2"><span className="label">Service</span>
              <input className="field" value={bill.name} onChange={(e) => update(bill.id, { name: e.target.value })} required />
            </label>
            <label className="block"><span className="label">Amount</span>
              <input className="field" value={bill.amount} onChange={(e) => update(bill.id, { amount: e.target.value })} required />
            </label>
            <label className="block"><span className="label">Cycle</span>
              <select className="field" value={bill.cycle} onChange={(e) => update(bill.id, { cycle: e.target.value as SystemBill["cycle"] })}>
                <option value="monthly">Monthly</option>
                <option value="yearly">Yearly</option>
                <option value="one-time">One-time</option>
              </select>
            </label>
            <label className="block"><span className="label">Due date</span>
              <input type="date" className="field" value={bill.dueDate} onChange={(e) => update(bill.id, { dueDate: e.target.value })} />
            </label>
            <label className="block"><span className="label">Status</span>
              <select className="field" value={bill.status} onChange={(e) => update(bill.id, { status: e.target.value as SystemBill["status"] })}>
                <option value="unpaid">Unpaid</option>
                <option value="paid">Paid</option>
              </select>
            </label>
          </div>
          <div className="mt-2 flex items-center justify-between gap-2">
            <input className="field flex-1" placeholder="Notes" value={bill.notes || ""} onChange={(e) => update(bill.id, { notes: e.target.value })} />
            <button type="button" onClick={() => setBills((current) => current.filter((b) => b.id !== bill.id))} className="text-[11px] text-red-400">Remove</button>
          </div>
        </div>
      ))}
      <button type="button" onClick={() => setBills((current) => [...current, { id: `bill-${Date.now()}`, name: "", amount: "", cycle: "monthly", dueDate: "", status: "unpaid" }])} className="btn btn-ghost !py-1.5 !text-[11px]">+ Add payment reminder</button>
      <button type="submit" disabled={busy} className="btn btn-primary">{busy ? "Saving…" : "Save bills"}</button>
      {message && <p className={message === "Saved." ? "form-ok" : "form-error"}>{message}</p>}
    </form>
  );
}
