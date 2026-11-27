# Branching and release workflow

## Branches

| Branch | Purpose | Deploys to |
|---|---|---|
| `main` | Production code. Protected — never commit directly. | Live site (Vercel Production) |
| `develop` | Integration branch. All finished work merges here first. | Vercel Preview / staging |
| `feature/*` | One piece of work, e.g. `feature/sms-otp`. Branches from `develop`. | Nothing until merged |
| `hotfix/*` | Urgent production fix. Branches from `main`. | Merge into both `main` and `develop` |

## Rules

1. **Never work on `main` directly.** It is the live site.
2. Always start from an up-to-date `develop`:
   ```bash
   git checkout develop
   git pull origin develop
   git checkout -b feature/my-change
   ```
3. Commit small, clear changes. Never commit:
   - `.env.local`, API keys, tokens, passwords
   - service-account JSON, signing keys, keystores
   - KYC documents or user data
   - `node_modules/`, `.next/` (already gitignored)
4. Push the feature branch and open a **Pull Request → develop**.
5. After testing on the preview deployment, open **PR: develop → main**. That merge is the release.
6. For an emergency fix: branch from `main`, fix, PR into `main`, then merge `main` back into `develop`.

## First-time setup (empty repository)

Git for Windows: https://git-scm.com/download/win (install with default options).

```bash
cd C:\Users\gmjug\OneDrive\Documents\Default Project\msu-store
git init
git remote add origin https://github.com/GMNjuguna/Msu-Store.git
git checkout -b develop
git add .
git commit -m "Initial Msu Store application"
git push origin develop main
```

Then in GitHub: **Settings → Branches → Add branch protection rule** for `main`:
- Require a pull request before merging
- Require at least 1 approval
- Block direct pushes

## Data safety

Never point development or preview deployments at the production Supabase project.
Keep two Supabase projects: **production** and **staging**. Apply migrations in numeric order
to each. Run `supabase/tests/access_control_test.sql` before promoting a migration to production.
Environment variables live in Vercel (Project → Settings → Environment Variables), never in git.
