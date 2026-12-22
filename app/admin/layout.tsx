import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/admin";
import { AdminGuide } from "@/components/admin/admin-guide";
import { LogoMark } from "@/components/logo";

const sections = [
  { href: "/admin", label: "Dashboard", desc: "Site numbers at a glance." },
  { href: "/admin/reports", label: "Reports", desc: "Problems users flagged. Review and resolve them." },
  { href: "/admin/users", label: "Users", desc: "Search people, warn or suspend accounts." },
  { href: "/admin/listings", label: "Listings", desc: "Hide or remove items that break the rules." },
  { href: "/admin/support", label: "Support", desc: "Messages from users who need help." },
  { href: "/admin/adverts", label: "Adverts", desc: "Manage the marketplace promo banner." },
  { href: "/admin/trends", label: "User trends", desc: "Signups, listings and chat activity." },
  { href: "/admin/requests", label: "Requests", desc: "Student requests (coming later)." },
  { href: "/admin/verification", label: "Verification", desc: "Approve campus email and vendor requests." },
];
const superSections = [
  { href: "/admin/kyc", label: "Identity checks", desc: "Private ID documents and verification status." },
  { href: "/admin/admins", label: "Admins", desc: "Add or remove admins and set their access." },
  { href: "/admin/seasons", label: "Seasons", desc: "Automatic Christmas, Valentine and event themes." },
  { href: "/admin/settings", label: "Settings", desc: "Site-wide options and allowed email domains." },
  { href: "/admin/audit", label: "Audit Log", desc: "A permanent record of every admin action." },
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin();
  const isSuper = admin.role === "super_admin";
  return (
    <div className="flex min-h-screen bg-[var(--app-bg)]">
      <aside className="hidden w-56 shrink-0 flex-col border-r border-[var(--app-border)] bg-[var(--app-surface)] p-4 md:flex">
        <Link href="/" className="mb-6 flex items-center gap-2">
          <LogoMark size={28} />
          <span className="text-sm font-extrabold text-accent">Msu Store</span>
        </Link>
        <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-muted">Admin area</p>
        <nav className="space-y-1">
          {sections.map((item) => (
            <Link key={item.href} href={item.href} className="block rounded-lg px-3 py-2 text-xs text-muted hover:bg-[var(--app-surface-2)] hover:text-accent">
              <span className="block font-semibold">{item.label}</span>
              <span className="mt-0.5 block text-[9px] leading-snug text-muted">{item.desc}</span>
            </Link>
          ))}
          {isSuper && <p className="px-3 pt-4 text-[10px] font-semibold uppercase tracking-wider text-muted">Super admin</p>}
          {isSuper && superSections.map((item) => (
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
            {admin.role === "super_admin" ? "Super Admin" : "Admin"}
          </span>
          <Link href="/" className="mt-3 block text-[10px] text-muted hover:text-accent">← Back to Marketplace</Link>
        </div>
      </aside>
      <main className="min-w-0 flex-1 p-4 md:p-8">
        <div className="mb-4 flex flex-wrap gap-2 md:hidden">
          {[...sections, ...(isSuper ? superSections : [])].map((item) => (
            <Link key={item.href} href={item.href} className="chip">{item.label}</Link>
          ))}
        </div>
        <AdminGuide />
        {children}
      </main>
    </div>
  );
}
