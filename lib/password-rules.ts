/** Shared by the browser forms and the server actions — same rules everywhere. */

const COMMON_PASSWORDS = new Set([
  "123456", "123456789", "12345678", "1234567890", "qwerty", "qwerty123",
  "password", "password1", "password123", "passw0rd", "p@ssw0rd", "admin",
  "admin123", "letmein", "welcome", "welcome1", "iloveyou", "abc123",
  "abcd1234", "111111", "000000", "654321", "monkey", "dragon", "sunshine",
  "princess", "football", "baseball", "trustno1", "master", "shadow",
  "superman", "batman", "starwars", "pokemon", "Msu Store", "maseno",
  "maseno2026", "student", "university", "changeme", "secret", "qwertyuiop",
]);

export interface PasswordRule {
  id: string;
  label: string;
  ok: boolean;
}

export interface PasswordCheck {
  rules: PasswordRule[];
  valid: boolean;
  strength: "Weak" | "Fair" | "Strong";
  score: number;
}

export function checkPassword(
  password: string,
  context: { username?: string; name?: string; email?: string } = {},
): PasswordCheck {
  const lower = password.toLowerCase();
  const nameParts = (context.name ?? "").trim().toLowerCase().split(/\s+/);
  const forbidden = [context.username, context.name, context.email, ...nameParts]
    .map((value) => (value ?? "").trim().toLowerCase())
    .filter((value) => value.length >= 3);
  const containsPersonal = forbidden.some((value) => lower.includes(value));

  const typed = password.length > 0;
  const rules: PasswordRule[] = [
    { id: "length", label: "12–64 characters", ok: typed && password.length >= 12 && password.length <= 64 },
    { id: "upper", label: "One uppercase letter", ok: typed && /[A-Z]/.test(password) },
    { id: "lower", label: "One lowercase letter", ok: typed && /[a-z]/.test(password) },
    { id: "number", label: "One number", ok: typed && /\d/.test(password) },
    { id: "special", label: "One special character", ok: typed && /[^A-Za-z0-9]/.test(password) },
    { id: "spaces", label: "No spaces at the start or end", ok: typed && password === password.trim() },
    { id: "personal", label: "No username, name or email in the password", ok: typed && !containsPersonal },
    { id: "common", label: "Not a common or breached password", ok: typed && !COMMON_PASSWORDS.has(lower) },
  ];

  const score = rules.filter((rule) => rule.ok).length;
  const valid = score === rules.length;
  return {
    rules,
    valid,
    strength: valid ? "Strong" : score >= 5 ? "Fair" : "Weak",
    score,
  };
}

export function firstPasswordError(
  password: string,
  context: { username?: string; name?: string; email?: string } = {},
): string | null {
  if (password.length < 12) return "Password must be at least 12 characters.";
  if (password.length > 64) return "Password must be 64 characters or fewer.";
  return checkPassword(password, context).valid
    ? null
    : "Password does not meet all the requirements below.";
}
