import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { Announcement } from "@/components/announcement";
import { AuthProvider } from "@/components/auth-provider";
import { MobileTabs } from "@/components/mobile-tabs";
import { PwaRegister } from "@/components/pwa-register";
import { NotificationListener } from "@/components/notification-listener";
import { AppSidebar } from "@/components/app-sidebar";
import { FestiveExperience } from "@/components/festive-experience";
import { SeasonDecor } from "@/components/season-decor";
import { FooterGate } from "@/components/footer-gate";
import { SupportModal } from "@/components/support-modal";
import { TopBar } from "@/components/top-bar";
import { ViewportSync } from "@/components/viewport-sync";
import { getAppConfig } from "@/lib/admin";
import { getCurrentUser, toViewer } from "@/lib/auth";
import { listConversations, listNotifications } from "@/lib/data";
import { getCurrentSeason, SEASON_EMOJI } from "@/lib/seasons";
import { syncVerificationNotifications } from "@/lib/verification";
import { createAdminClient } from "@/lib/supabase/admin";
import { syncBillNotifications } from "@/lib/bills";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
  fallback: ["system-ui", "sans-serif"],
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  display: "swap",
  fallback: ["system-ui", "sans-serif"],
});

const description =
  "Buy and sell items with students on campus. Post products, chat with sellers, and find great deals on Msu Store.";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"),
  title: {
    default: "Msu Store | Buy and sell on campus",
    template: "%s | Msu Store",
  },
  description,
  applicationName: "Msu Store",
  openGraph: {
    title: "Msu Store | Buy and sell on campus",
    description,
    siteName: "Msu Store",
    type: "website",
    locale: "en_KE",
    images: [
      { url: "/og.png", width: 1200, height: 630, alt: "Msu Store — Buy and sell on campus" },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Msu Store | Buy and sell on campus",
    description,
    images: ["/og.png"],
  },
  icons: {
    icon: [
      { url: "/favicon.ico?v=3", sizes: "any" },
      { url: "/icon.svg?v=3", type: "image/svg+xml" },
      { url: "/icon-192.png?v=3", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png?v=3", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/apple-touch-icon.png?v=3", sizes: "180x180", type: "image/png" }],
  },
  manifest: "/site.webmanifest",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#C81E1E",
  interactiveWidget: "resizes-content",
};

export const dynamic = "force-dynamic";

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const [user, config, season] = await Promise.all([getCurrentUser(), getAppConfig(), getCurrentSeason()]);
  try { await createAdminClient().rpc("expire_old_listings"); } catch { /* expiry runs when service role is configured */ }
  const announcementText = typeof config.announcement === "string" ? config.announcement : "";
  let unreadCount = 0;
  let notifications: Awaited<ReturnType<typeof listNotifications>> = [];
  if (user) {
    await syncVerificationNotifications();
    if (user.role === "super_admin") await syncBillNotifications(user.id);
    const [conversations, notes] = await Promise.all([
      listConversations(user.id),
      listNotifications(user.id),
    ]);
    unreadCount = conversations.reduce((sum, c) => sum + (c.unreadCount ?? 0), 0);
    notifications = notes;
  }

  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <Script
          id="theme-init"
          strategy="beforeInteractive"
          dangerouslySetInnerHTML={{
            __html: "try{var t=localStorage.getItem('msu-store-theme')||localStorage.getItem('biasharacampus-theme')||localStorage.getItem('msutrade-theme')||'light';if(t!=='dark'){document.documentElement.classList.add('light')}}catch(e){document.documentElement.classList.add('light')}",
          }}
        />
      </head>
      <body className={`${inter.variable} ${jakarta.variable} flex min-h-screen flex-col ${season ? `season-${season.theme}` : ""}`}>
        <PwaRegister />
        <ViewportSync />
        <SeasonDecor theme={season?.theme} />
        {season && (
          <FestiveExperience
            theme={season.theme}
            title={season.title || season.name}
            message={season.message}
            ctaLabel={season.ctaLabel}
            ctaHref={season.ctaHref}
          />
        )}
        <AuthProvider>
          {user && <NotificationListener userId={user.id} enabled={Boolean(user.notificationsEnabled)} />}
          {user && user.status && user.status !== "active" && (
            <div className="border-b border-red-500/30 bg-red-500/10 px-4 py-2 text-center text-[11px] text-red-300">
              <span className="font-semibold capitalize">{user.status}.</span>{" "}
              {user.statusReason || "Your account has restricted access."}{" "}
              {user.suspendedUntil && `Until ${new Date(user.suspendedUntil).toLocaleString("en-GB")}. `}
              Contact support: <a className="underline" href="mailto:masenostore@gmail.com">masenostore@gmail.com</a>
            </div>
          )}
          {season && (
            <div className="season-banner flex items-center justify-center gap-2 border-b border-[var(--accent)]/25 bg-[var(--accent-soft)] px-4 py-1.5 text-center text-[11px] font-semibold text-[var(--app-text)]">
              <span aria-hidden>{SEASON_EMOJI[season.theme]}</span>
              <span>{season.title || season.name}{season.message ? ` — ${season.message}` : ""}</span>
            </div>
          )}
          <Announcement text={announcementText} />
          <TopBar viewer={user ? toViewer(user) : null} unreadCount={unreadCount} notifications={notifications} season={season?.theme} />
          <div className="mx-auto flex w-full max-w-[1600px] flex-1">
            {user && (
              <aside className="sticky top-14 hidden h-[calc(100vh-3.5rem)] w-[200px] shrink-0 border-r border-[var(--app-border)] md:block">
                <AppSidebar />
              </aside>
            )}
            <main className="min-w-0 flex-1 pb-20 md:pb-0">{children}</main>
          </div>
          <FooterGate />
          {user && <MobileTabs unreadCount={unreadCount} loggedIn />}
          <SupportModal viewer={user ? { name: user.name, email: user.email } : undefined} />
        </AuthProvider>
      </body>
    </html>
  );
}
