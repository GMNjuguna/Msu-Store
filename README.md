# Msu Store

A simple student marketplace with exactly two sections: **Marketplace** and **Inbox & Chats**.
Buyers and sellers are real Supabase Auth accounts; all listings, chats, photos, and reports live
in Supabase. No demo data and no AI features.

## Run locally

```bash
npm install
cp .env.example .env.local   # fill in your Supabase URL + anon key
npm run dev
```

Requires **Node.js 22.12+** (see `.nvmrc`; Node 24 recommended). Older Node releases cannot load
an ESM dependency used by Tailwind 4 and will fail the build with
`require() of ES Module ... magic-string not supported`.

Open <http://localhost:3000>. The app requires Supabase credentials; there is no local mock mode.

## Supabase dashboard setup (step by step)

1. **Create a project** at [supabase.com](https://supabase.com).
2. **Run the migration:** open the SQL editor, paste `supabase/migrations/0001_initial.sql`,
   and run it. It creates every table, index, trigger, RLS policy, storage bucket policy, and
   adds `messages` to the realtime publication.
3. **Enable email auth:** Authentication → Providers → Email → enable it. Turn on email
   confirmations. In Authentication → Email Templates, make sure the confirmation, recovery,
   and magic-link templates include `{{ .Token }}` so users receive a 6-digit code.
4. **Configure OTP security:** Authentication → Providers → Email → set OTP expiry to
   10 minutes and rate limiting/attempt limits to 5 where available. Supabase handles hashing,
   expiry, and attempt limits; the `otp_codes` table is server-only metadata with no client
   access.
5. **SMTP:** for real delivery, Authentication → Settings → SMTP and add your provider
   (Resend, Postmark, etc.). Otherwise Supabase's default mailer is rate limited and may land
   in spam.
6. **URLs:** Authentication → URL Configuration → Site URL `http://localhost:3000` (or your
   live domain) and add `http://localhost:3000/**` (plus your domain) to Redirect URLs.
   Set `NEXT_PUBLIC_SITE_URL` in `.env.local` to the same origin.
7. **Storage:** the migration creates `product-images` and `avatars` buckets with public read,
   5 MB limit, JPG/PNG/WebP only, and upload paths restricted to the signed-in user's ID folder.
8. **Realtime:** the migration adds `public.messages` to `supabase_realtime`. If your project
   uses a different publication name, add the table manually in Database → Publications.

## Database structure

- `profiles` — id → `auth.users`, name, unique username, avatar_url, phone, campus_area, created_at
- `products`, `product_images` — listings and their ordered photos
- `conversations`, `messages` — one chat per product + buyer, with read receipts
- `blocks`, `reports` — basic trust and safety
- `otp_codes` — server-only OTP metadata (no RLS policies, no client grants)

A trigger creates a `profiles` row whenever an `auth.users` row is inserted. `profiles` select is
owner-only; a `public_profiles` view exposes only public columns to everyone. Phone is never
returned in public queries.

## Build note

`npx tsc --noEmit` and a full `npm run build` both pass on Node 24 and Next.js 16.4.6, including
prerendering of the synthetic `/_global-error` page. The older note about a `useContext` failure
was environment-specific and no longer applies. On Node 22.11 or older, either upgrade Node or run
the build with `NODE_OPTIONS=--experimental-require-module npm run build`.

## Stack and folders

- Next.js 16 App Router, React 19, Tailwind 4
- `@supabase/ssr` browser client (`lib/supabase/client.ts`) and server client (`lib/supabase/server.ts`)
- Server actions in `app/actions/`, server queries in `lib/data.ts`
- Photo compression in `lib/client/image.ts`, upload route in `app/api/upload/route.ts`
- Realtime chat in `components/chat-room.tsx`
- SQL migration in `supabase/migrations/0001_initial.sql`

## Conversation upgrade setup

Run `supabase/migrations/0002_conversation_upgrade.sql` after the initial migration. It adds:

- Rich messages (type, reply, edit, delete, delivery/read state), offers, meetups, meetup spots,
  deals, reviews, conversation settings, notifications, and campus verification tables.
- RLS on every new table and atomic RPCs: `accept_offer`, `counter_offer`, `complete_deal`,
  `release_reservation`, `expire_offers`.
- Realtime publication entries for `messages`, `offers`, `meetups`, `deals`, `notifications`.

Extra dashboard steps:

- Add `supabase/migrations/0002_conversation_upgrade.sql` via the SQL editor.
- Set `RESEND_API_KEY` in `.env.local` if you want real campus-email verification codes. The
  allowed domains are in `app_config` → `campus_email_domains`.
- Schedule `select public.expire_offers()` (Supabase Cron or external scheduler) for 48-hour
  offer expiry.
- In-app notifications and browser push are implemented (see below). The 15-minute unread-email
  digest (scheduled Edge Function) is not part of this build.

## Browser push notifications

Run `supabase/migrations/0017_web_push.sql` after 0016. It adds `push_subscriptions` (owner-only
RLS, written via `save_push_subscription` / `remove_push_subscription`), a `push_sent_at` marker on
`notifications`, and a partial index for the pending queue.

1. Generate VAPID keys once: `npm run vapid:keys`. Put them in `.env.local` as
   `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` and `VAPID_SUBJECT` (a `mailto:` address).
2. Add `SUPABASE_SERVICE_ROLE_KEY` (server-only — never prefix it with `NEXT_PUBLIC_`) and a long
   random `CRON_SECRET`.
3. In Profile, turn on **Browser notifications**. The app asks for permission, registers `/sw.js`,
   subscribes with the VAPID key and saves the subscription for that account. Turning it off
   removes the subscription.
4. Schedule `/api/push/send` every 1–5 minutes. Both `GET` (Vercel Cron) and `POST` (GitHub
   Actions, cron-job.org) are accepted. It requires `Authorization: Bearer $CRON_SECRET`, reads
   unsent notifications from the last 24 hours using the service role, sends them through the
   service worker, and marks them delivered. Stale subscriptions (410/404) are deleted
   automatically.

   The repository includes `.github/workflows/push.yml`, which calls the endpoint every 5
   minutes. Set the `CRON_URL` (your `/api/push/send` URL) and `CRON_SECRET` repository secrets.
   No `vercel.json` cron block is committed: on plans without sub-daily Vercel Cron, even a valid
   application can fail deployment because the schedule itself isn't permitted. **If** your Vercel
   plan allows it, use Vercel Cron instead with a `vercel.json` containing
   `{ "crons": [{ "path": "/api/push/send", "schedule": "*/5 * * * *" }] }`; Vercel sends the
   bearer header automatically when a `CRON_SECRET` project variable exists. Don't enable two
   schedulers long-term.

Without VAPID keys the toggle still enables in-app/realtime notifications, with a note that push
delivery is not configured. Nothing is sent while the user has notifications switched off.

## Test checklist

1. Sign up with a strong password → receive 6-digit code → verify → avatar shows `@username`.
2. Post an item with 1–5 photos → it appears in Marketplace newest first.
3. Search and filter by category, price, condition; load more; show sold toggle.
4. Use a second account: open the item → Chat with Seller → messages appear live on both sides.
5. Mark an item as sold → it leaves the default feed but shows with “Show sold”.
6. Use Forgot password → recovery code → set a new password → log in with the new one.
7. Block a seller → their listings disappear and chat is blocked.
8. Two accounts: send messages → typing indicator, read ticks, reply, edit, delete, image viewer.
9. Make an offer from the buyer; counter from the seller; accept → product shows Reserved.
10. Propose a meetup at a campus spot; confirm it; Add to calendar downloads an .ics file.
11. Both people tap Mark deal as done → product becomes Sold; leave reviews on each other.
12. Pin, mute and archive a conversation; check tabs, search, unread badge and notification bell.
13. Send a message containing "send deposit" → warning appears for the receiver.
14. Normal user cannot open `/admin` (404) and cannot change their own role/status via API.
15. Admin cannot act on another admin or super admin; super admin can promote/demote admins.
16. Suspended user sees the banner and cannot post/message; banned user cannot log in.
17. Admin opens a reported conversation → audit log records the view; admins cannot search chats.
18. Super admin exports the audit log as CSV.
19. Turn on Browser notifications, close the tab, send a message from another account → a push
    notification arrives; clicking it opens the conversation. Turn notifications off → no further
    push arrives.

## Role-based access control (admin area)

Run `supabase/migrations/0003_rbac_admin.sql` in the SQL editor. It adds:

- `profiles.role` (`user`, `admin`, `super_admin`), `status` (`active`, `suspended`, `banned`),
  suspension details and reason.
- Helper functions `is_admin()` and `is_super_admin()`, used in RLS policies.
- Column-level protection so users cannot change their own role/status through the API.
- Hierarchy RPCs: `set_user_role`, `set_user_status`, `warn_user`, `moderate_product`,
  `update_report`, `review_verification`, `set_app_config`, `delete_user_data`,
  `log_report_view`, plus `assert_active_user()` write guards.
- `audit_logs` (insert-only via RPCs), richer reports, verification requests and warnings.
- Suspended/banned users are blocked from posting, messaging and making offers at the database
  level; banned users cannot log in.

### First super admin (one-time manual step)

1. Sign up normally in the app with your own email.
2. Open `supabase/super_admin_seed.sql`, replace `your@email.com` with your real email, and run
   it once in the Supabase SQL editor.
3. Delete the file or restore the placeholder afterwards — never commit your real admin email.

No sign-up flow, URL parameter or secret in the app can grant admin rights.

### Admin area

- `/admin` is hidden from non-admins (404) by `proxy.ts` and server-side checks in
  `app/admin/layout.tsx`.
- Admins must enable Supabase TOTP 2FA from the banner on `/profile` before `/admin` opens.
- Sections: Dashboard, Reports, Users, Listings, Requests (placeholder), Verification;
  super admins also get Admins, Settings and Audit Log.
- Sensitive actions (role changes, bans, data deletion) require re-entering your password.
- Admins cannot browse private conversations. They can only see the messages around a reported
  message from a report, and each such view is written to the audit log.
- Audit log export: `/api/admin/audit/export` (super admin only).

Email alerts for sensitive admin events and true admin session-length controls are not included —
configure those with a Supabase Edge Function / cron and your SMTP provider if needed.

## Security and support update

Run `supabase/migrations/0004_security_support.sql` after the earlier three, then
`supabase/migrations/0005_account_check.sql` (adds `account_exists()` and `update_my_profile()`),
then `supabase/migrations/0006_guest_support.sql` (adds `submit_support_ticket()` so guests can send support requests),
and `supabase/migrations/0007_adverts.sql` (admin-managed advert carousel), then
`supabase/migrations/0008_media_notifications_seasons.sql` (poster/support uploads and notification preference),
then `supabase/migrations/0009_terms_and_ai.sql` (terms acceptance and role-scoped AI context),
then `supabase/migrations/0010_phone_identity_verification.sql` (private ID documents; phone OTP RPCs are unused),
then `supabase/migrations/0011_verification_notifications.sql` (verification status notifications),
then `supabase/migrations/0012_verification_reminders.sql` (bell reminders for unfinished verification),
then `supabase/migrations/0013_approver_document_access.sql` (super admin sees submitted ID details),
`supabase/migrations/0014_credential_fields.sql` (phone/student/Kenyan ID details),
`supabase/migrations/0015_account_deletion.sql` (user-initiated account deletion),
`supabase/migrations/0016_verification_consent.sql` (recorded consent for verification data),
`supabase/migrations/0017_web_push.sql` (browser push subscriptions and delivery tracking),
`supabase/migrations/0018_verification_hardening.sql` (server-only OTP RPCs; phone OTP is unused),
`supabase/migrations/0019_document_noncompliance_withdrawal.sql` (withdraw listings when documents are rejected),
`supabase/migrations/0020_neutral_verification_wording.sql` (neutral verification notifications + tracking),
and `supabase/migrations/0022_admin_categories_and_listing_expiry.sql` (admin categories, 31-day listing expiry and bills-ready roles).
In plain English 0004:

- Recreates `public_profiles` with `security_invoker = true`, so the view respects RLS and column privileges.
- Grants anon/authenticated SELECT only on public profile columns; private fields are read by owners via `get_my_profile()` and by admins via the audited `admin_get_user_private()` function.
- Adds a public read policy that only exposes active (not suspended/banned) profiles.
- Keeps role/status locked from client updates.
- Adds `support_tickets` with RLS (anyone creates, users read their own, admins manage all) and the audited `reply_support_ticket()` RPC.
- Hides sold/hidden/removed listings from public reads and adds indexes used by RLS.
- Adds `get_product_status()` so direct links to sold items show a friendly page.

Optional manual test script: `supabase/tests/access_control_test.sql` (run with `set local role anon/authenticated`).

### Custom SMTP (Resend) — exact steps
1. resend.com → **API Keys → Create API Key** (sending access). Copy the `re_...` key.
2. Supabase → **Project Settings → Authentication → SMTP Settings** (or Authentication → Emails → SMTP Settings).
3. Enable **Custom SMTP** and enter: Host `smtp.resend.com`, Port `465`, Username `resend`, Password `re_...`, Sender email `onboarding@resend.dev` for testing (only sends to your own Resend email) or a verified domain address for production, Sender name `Msu Store`.
4. Save. Then Authentication → Email Templates → paste the `{{ .Token }}` templates.
5. Supabase default email is capped at 2/hour and cannot be customised on new free projects — custom SMTP removes both limits.

Brevo works too: host `smtp-brevo.com`, port `465`, username = your Brevo login, password = SMTP key.

### Free verification (no SMS)
Verification is now **document-based and free**. In **Profile → Verify your identity** a user enters
their full name, phone number (as a contact detail only, no code is sent), student ID or Kenyan ID
number, consents to processing, and uploads a photo of the document from camera or gallery. The
photo goes to a **private** bucket (`kyc-documents`); only the owner and authorised admins can read
it. The system stores a hash of the document number for matching. **Super Admin → Identity checks**
shows the document and the submitted details; to approve, the reviewer types the full ID number
from the document and the server compares hashes before allowing approval. Reviews are audited.

No SMS or WhatsApp OTP is sent by this application. Email OTP for sign-up/reset still uses
Supabase Auth SMTP (Gmail). WhatsApp in the footer is only a support link.

Verification events create in-app notifications (credentials awaiting verification, validated, or
rejected). These appear in the Inbox bell and, when the user has enabled browser notifications on
Profile, as desktop and web-push notifications too.

### Getting a Resend API key (for support emails)
1. Open **https://resend.com** and sign up / log in with your email.
2. Verify your account email if prompted.
3. In the left menu open **API Keys** → click **Create API Key**.
4. Name it `msu-store`, choose **Sending access**, select all permissions if asked, then **Create**.
5. Copy the key — it starts with `re_` and is shown only once. Store it as `RESEND_API_KEY` in
   Vercel (Secret) and never commit it.
6. To send to addresses other than your own Resend signup email, open **Domains** → **Add Domain**,
   enter your domain, add the DNS records Resend shows, wait for **Verified**, then set
   `EMAIL_FROM=Msu Store <support@your-verified-domain>` in Vercel.
7. Restart/redeploy after changing variables. The app sends a copy of each support ticket to
   `masenostore@gmail.com`; without Resend config, tickets still save and appear in Admin → Support.

### Admin categories, listing expiry and system bills
- Roles: `super_admin` (oversees all, only one who can grant admin roles, cannot demote/delete self),
  `finance_admin` (accounts/records + colourful PDF with Msu Store logo via **Admin → Finance**;
  cannot hold money), `support_admin` (Customer Service: users, support, listings, verification),
  `developer_admin` (settings, adverts, seasons, audit). All role changes are super-admin-only and audited.
- Listings expire **31 days** after posting. The server hides expired listings and notifies owners once.
  On posting, users are notified of the expiry date; **My listings** shows days remaining.
- **Super Admin → System bills** tracks hosting/database/domain/email payments with due dates and
  automatic bell notifications.
- **Weekly maintenance**: `.github/workflows/maintenance.yml` calls
  `POST /api/system/maintenance` with `Authorization: Bearer $CRON_SECRET` to expire 31-day
  listings and check bills even when nobody visits. Set GitHub secret
  `MAINTENANCE_URL = https://your-domain/api/system/maintenance` (reuse `CRON_SECRET`).
- **Finance Admin** is excluded from `is_admin()` in the database, so it has only read-only
  bookkeeping access; moderation, user management and verification RPCs are blocked for it.
  Audit CSV export is restricted to Super Admin.

### Kenya compliance checklist (to complete as a business)
These are registrations/approvals to arrange outside the codebase, with a Kenyan lawyer/accountant:

- **Business registration** — register the business name/company with the **eCitizen / Registrar of Companies** (form CR12/certificate).
- **Tax** — obtain a **KRA PIN** and register for VAT/income tax as applicable; issue receipts if fees are charged.
- **Data protection** — register with the **Office of the Data Protection Commissioner (ODPC)** as a data controller/handler; keep a privacy notice, consent records and breach procedure (Data Protection Act, 2019; Constitution Article 31).
- **Consumer protection** — comply with the **Consumer Protection Act, 2019** (accurate listings, fair terms, complaint handling).
- **Counterfeit/IP** — comply with the **Anti-Counterfeit Act**; prohibit counterfeit goods and handle takedown notices.
- **Cybercrime** — comply with the **Computer and Cybercrimes Act, 2019** (report serious incidents to the relevant authority).
- **Payments** — if charging posting fees, use a licensed payment provider (M-Pesa Daraja / bank / card) and do not store card details yourself.
- **Play Store / app** — Google Play developer account, privacy policy URL, data-safety declaration, and app signing key.

### Going live / Play Store
- Deploy with HTTPS. The web manifest and `public/sw.js` make the app installable as a PWA.
  Register a service worker only in production. For Play Store, wrap the deployed URL with
  Bubblewrap (Trusted Web Activity), generate the signing key locally, and publish
  `/.well-known/assetlinks.json` with the app package name and SHA-256 fingerprint.
- Never commit `.env.local`, signing keys, service account JSON or credentials files (see `.gitignore`).
- GitHub branches: `main` = production (protected, deployed), `develop` = integration,
  `feature/*` = short-lived work, `hotfix/*` = urgent production fixes. Merge via PR.
- **Never develop against live data.** Keep separate Supabase projects for production and staging.
  Store each project's URL/anon key only in that environment's variables, apply migrations in order,
  and run the access-control test script before promoting a migration to production.

### Terms acceptance and Msu Assistant
Sign-up requires an explicit checkbox accepting the Terms of Service and Privacy Policy; the server
rejects sign-up without it and stores `terms_accepted_at` on the profile (migration 0009).

A floating **Ask Msu AI** button is available to logged-in users. The server calls
`ai_support_context()` so the model receives only data appropriate to the caller's role: users see
their own listings/messages, admins see moderation queues, super admins see site totals. Legal
answers are scoped by role and point to the Terms/Privacy pages. Without `AI_API_KEY`, the assistant
answers from live app data using built-in rules; with a key it uses any OpenAI-compatible API
(`AI_BASE_URL`, `AI_MODEL`). Keys stay server-side.

### Brand and footer
The accent color is now red (`#ff5252` in dark theme, `#c81e1e` in light theme), used by the
logo, buttons and links. `node scripts/generate-assets.mjs` regenerates the favicons, app icons
and share image from the same mark. The footer lists the campus areas we serve, support email,
and optional WhatsApp/Channel links. Add these to `.env.local` to show them (see `.env.example`):

```bash
NEXT_PUBLIC_WHATSAPP_NUMBER=254712345678
NEXT_PUBLIC_WHATSAPP_CHANNEL_URL=https://chat.whatsapp.com/your-invite-link
```

### Finding a seller's posts
Every listing card shows the seller's `@username`. Buyers can type `@username` in the top search
bar to see all active listings from that seller, or type the username without `@` (which matches
listing text and seller usernames together). Sellers can simply tell buyers their `@username`.

Ten ready-to-use promotional posters (SVG + PNG in multiple specs) live in `public/posters/`.
Regenerate them with `node scripts/generate-posters.mjs`.

The editorial poster (`public/posters/editorial/poster-1.html` + `.png`, 1080×1350, solid
red) uses the real logo, fonts, icons, mobile app screenshot and 3 live listings.
Refresh its listing cards from Supabase with `node scripts/sync-poster-listings.mjs`.

### Photos, notifications and seasons
- Admins can upload a poster image in **Admin Panel → Adverts**; guests can attach a screenshot in
  **Contact support**. Both upload to public Supabase Storage buckets created by migration 0008
  (`advert-posters`, `support-attachments`). Support attachments also appear in the email to
  `masenostore@gmail.com`.
- **Profile → Browser notifications** requests the browser permission and stores the preference in
  `profiles.notifications_enabled`. A realtime listener shows a desktop notification for new
  in-app notifications while the tab is open. Browsers block notifications when permission is denied.
- **Admin Panel → Seasons** (super admin) configures date ranges for Christmas, Valentine's, Easter,
  New Year or custom events. The app activates them automatically from the server date — no cron job
  or manual switch. Christmas adds falling snow and a hat on the logo; Valentine's and Easter shift
  the accent color. Ranges like `12-20` → `01-05` work across New Year.

### Advert banner
Admins manage the promotional carousel at **Admin Panel → Adverts**. Each slide has a title,
optional subtitle, button label/link, optional background image, gradient style, order and
visibility. Only active slides are shown on the marketplace; the carousel rotates automatically
and works on phones and desktops. Run migration `0007_adverts.sql` first.

### Performance notes
User lookup and app configuration are deduplicated per request, and public config/advert reads use
a short 20-second in-process cache. Independent database queries now run in parallel, search
navigation is non-blocking, and mutations invalidate the relevant cache entries immediately.

### Support tickets by email (Resend REST API)
Any visitor, logged in or not, can use **Contact support**. The ticket is saved in
`support_tickets` and a copy is emailed to `masenostore@gmail.com`. To enable the email:

1. resend.com → **API Keys → Create API Key** (sending access).
2. Add to `msu-store/.env.local` (never commit it):
   ```bash
   RESEND_API_KEY=re_........
   EMAIL_FROM=Msu Store <onboarding@resend.dev>
   ```
3. For real recipients, verify a domain in Resend and set `EMAIL_FROM` to an address on it
   (e.g. `Msu Store <support@yourdomain.com>`). `onboarding@resend.dev` only sends to your own Resend account email.
4. Restart the dev server. Without `RESEND_API_KEY`, tickets still save and appear in
   Admin Panel → Support; no email is sent.

### Avatars bucket check
In Supabase Storage the `avatars` bucket must exist, be public, allow JPG/PNG/WebP up to 5 MB, and have insert/update/delete policies where `(storage.foldername(name))[1] = auth.uid()::text`. These come from migration 0001; rerun it if missing. Profile photos are cropped square and compressed before upload.

## Manual actions outside this repo

- Update the email sender name/domain in your SMTP provider and Supabase email templates.
- Use your real domain in `NEXT_PUBLIC_SITE_URL`, Supabase Site URL, and Redirect URLs.
- Rename the Supabase/Firebase project display names in their dashboards if desired.
