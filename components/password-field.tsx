"use client";

import { useMemo, useState } from "react";
import { Check, Eye, EyeOff } from "@/components/icons";
import { checkPassword } from "@/lib/password-rules";

export function PasswordField({
  id, name, label, placeholder, autoComplete, value, onChange, context, checklist = true,
  matchValue, onBlur,
}: {
  id: string;
  name: string;
  label: string;
  placeholder?: string;
  autoComplete?: string;
  value: string;
  onChange: (value: string) => void;
  context?: { username?: string; name?: string; email?: string };
  checklist?: boolean;
  matchValue?: string;
  onBlur?: () => void;
}) {
  const [visible, setVisible] = useState(false);
  const [focused, setFocused] = useState(false);
  const result = useMemo(
    () => checkPassword(value, context),
    [value, context?.username, context?.name, context?.email],
  );
  const matches = matchValue !== undefined && value.length > 0 && value === matchValue;

  return (
    <div>
      <label className="label" htmlFor={id}>{label}</label>
      <div className="relative">
        <input
          id={id}
          name={name}
          type={visible ? "text" : "password"}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => { setFocused(false); onBlur?.(); }}
          className={`field !py-2 ${matches || checklist ? "!pr-16" : "!pr-10"}`}
          placeholder={placeholder}
          autoComplete={autoComplete}
          required
          maxLength={64}
        />
        <div className="absolute right-2 top-1/2 flex -translate-y-1/2 items-center gap-1">
          {matches && <Check className="h-4 w-4 text-green-400" aria-label="Passwords match" />}
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            aria-label={visible ? "Hide password" : "Show password"}
            className="p-1 text-muted hover:text-accent"
          >
            {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {checklist && value.length > 0 && (
        focused ? (
          <div className="mt-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-2)] p-2">
            <ul className="grid gap-0.5 sm:grid-cols-2">
              {result.rules.map((rule) => (
                <li key={rule.id} className={`flex items-center gap-1 text-[10px] ${rule.ok ? "text-green-400" : "text-muted"}`}>
                  <span className={`flex h-3 w-3 shrink-0 items-center justify-center rounded-full border ${rule.ok ? "border-green-400 bg-green-400/10" : "border-[var(--app-border)]"}`}>
                    {rule.ok && <Check className="h-2 w-2" />}
                  </span>
                  {rule.label}
                </li>
              ))}
            </ul>
            <div className="mt-1.5 flex items-center gap-2">
              <div className="flex flex-1 gap-1">
                {[0, 1, 2].map((segment) => {
                  const active = result.strength === "Strong" ? segment < 3 : result.strength === "Fair" ? segment < 2 : segment < 1;
                  const color = result.strength === "Strong" ? "bg-green-400" : result.strength === "Fair" ? "bg-amber-400" : "bg-red-400";
                  return <span key={segment} className={`h-1 flex-1 rounded-full ${active ? color : "bg-[var(--app-border)]"}`} />;
                })}
              </div>
              <span className={`text-[10px] font-semibold ${result.strength === "Strong" ? "text-green-400" : result.strength === "Fair" ? "text-amber-400" : "text-red-400"}`}>
                {result.strength}
              </span>
            </div>
          </div>
        ) : (
          <p className="mt-1 flex flex-wrap gap-x-2 text-[10px] text-muted">
            <span className={result.rules[0].ok ? "text-green-400" : ""}>12+ chars</span>
            <span className={result.rules[1].ok ? "text-green-400" : ""}>upper</span>
            <span className={result.rules[2].ok ? "text-green-400" : ""}>lower</span>
            <span className={result.rules[3].ok ? "text-green-400" : ""}>number</span>
            <span className={result.rules[4].ok ? "text-green-400" : ""}>symbol</span>
            <span className="text-accent">· {result.strength}</span>
          </p>
        )
      )}
    </div>
  );
}
