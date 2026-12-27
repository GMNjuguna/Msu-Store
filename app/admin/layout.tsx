import Link from "next/link";
import { requireAdmin, ROLE_LABELS } from "@/lib/admin";
import { AdminGuide } from "@/components/admin/admin-guide";
import { LogoMark } from "@/components/logo";

type NavItem = { href: string; label: string; desc: string };

const NAV: Record<string, NavItem[]> = {
  common: [{ href: "/admin", label: "Dashboard", desc: "Site numbers at a glance." }],
  finance: [
    { href: "/admin/finance", label: "Finance", desc: "Accounts, records and colourful PDF reports." },
    { href: "/admin/reports", label: "Reports", desc: "Review item and user reports." },
    { href: "/admin/trends", label: "User trends", desc: "Signups, listings and chat activity." },
    { href: "/admin/audit", label: "Audit Log", desc: "Permanent record of admin actions." },
  ],
  support: [
    { href: "/admin/support", label: "Support", desc: "Messages from users who need help." },
    { href: "/admin/users", label: "Users", desc: "Search people, warn or suspend accounts." },
    { href: "/admin/listings", label: "Listings", desc: "Hide or remove items that break the rules." },
    { href: "/admin/verification", label: "Verification", desc: "Campus email and vendor requests." },
    { href: "/admin/kyc", label: "Identity checks", desc: "Private ID documents and verification status." },
    { href: "/admin/reports", label: "Reports", desc: "Problems users flagged." },
  ],
  developer: [
    { href: "/admin/adverts", label: "Adverts", desc: "Manage the marketplace promo banner." },
    { href: "/admin/seasons", label: "Seasons", desc: "Automatic date-based themes." },
    { href: "/admin/settings", label: "Settings", desc: "Site-wide options and allowed email domains." },
    { href: "/admin/audit", label: "Audit Log", desc: "Permanent record of admin actions." },
  ],
  super: [
    { href: "/admin/bills", label: "System bills", desc: "Hosting and service payment reminders." },
    { href: "/admin/admins", label: "Admins", desc: "Grant roles and oversight of all admin categories." },
    { href: "/admin/finance", label: "Finance", desc: "Accounts and PDF exports." },
    { href: "/admin/kyc", label: "Identity checks", desc: "Private ID documents and verification status." },
    { href: "/admin/adverts", label: "Adverts", desc: "Manage the marketplace promo banner." },
    { href: "/admin/seasons", label: "Seasons", desc: "Automatic date-based themes." },
    { href: "/admin/settings", label: "Settings", desc: "Site-wide options and allowed email domains." },
    { href: "/admin/legal", label: "Legal exports", desc: "Documented lawful disclosure of a conversation." },
    { href: "/admin/audit", label: "Audit Log", desc: "Permanent record of admin actions." },
  ],
};

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin();
  const role = admin.role || "admin";
  const isSuper = role === "super_admin";
  const items: NavItem[] = [
    ...NAV.common,
    ...(isSuper
      ? [
          ...NAV.support,
          ...NAV.finance,
          ...NAV.developer,
          ...NAV.super,
        ]
      : role === "finance_admin"
        ? NAV.finance
        : role === "developer_admin"
          ? NAV.developer
          : NAV.support),
  ].filter((item, index, list) => list.findIndex((other) => other.href === item.href) === index);

  return (
    <div className="flex min-h-screen bg-[var(--app-bg)]">
      <aside className="hidden w-56 shrink-0 flex-col border-r border-[var(--app-border)] bg-[var(--app-surface)] p-4 md:flex">
        <Link href="/" className="mb-6 flex items-center gap-2">
          <LogoMark size={28} />
          <span className="text-sm font-extrabold text-accent">Msu Store</span>
        </Link>
        <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-muted">Admin area</p>
        <nav className="space-y-1">
          {items.map((item) => (
            <Link key={item.href} href={item.href} className="block rounded-lg px-3 py-2 text-xs text-muted hover:bg-[var(--app-surface-2)] hover:text-accent">
              <span className="block font-semibold">{item.label}</span>
              <span className="mt-0.5 block text-[9px] leading-snug text-muted">{item.desc}</span>
            </Link>
          ))}
        </nav>
        <div className="mt-auto border-t border-[var(--app-border)] pt-4">
          <p className="text-xs font-semibold">{admin.name}</p>
          <p className="text-[10px] text-accent">@{admin.username}</p>
          <span className="mt-1 inline-block rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[9px] font-bold text-accent">
            {ROLE_LABELS[role] || "Admin"}
          </span>
          <Link href="/" className="mt-3 block text-[10px] text-muted hover:text-accent">← Back to Marketplace</Link>
        </div>
      </aside>
      <main className="min-w-0 flex-1 p-4 md:p-8">
        <div className="mb-4 flex flex-wrap gap-2 md:hidden">
          {items.map((item) => (
            <Link key={item.href} href={item.href} className="chip">{item.label}</Link>
          ))}
        </div>
        <AdminGuide />
        {children}
      </main>
    </div>
  );
}
