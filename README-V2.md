# Link41 Version 2 — Accounts & Customer Dashboard

This update adds public email registration/sign-in, a personal dashboard, server-side per-user link ownership, link listing/deactivation, and QR downloads. Public short-link redirects continue to work without an account.

## Important: deploy in this order

1. Back up your current repository files and existing Supabase Edge Function.
2. In Supabase → SQL Editor, run `supabase/account-migration.sql`.
3. Replace the Edge Function source in `supabase/functions/link41-api/index.ts` with this package's version.
4. From the project folder run: `supabase functions deploy link41-api --no-verify-jwt`.
5. Upload the contents of this package to the root of the existing GitHub repository, replacing the matching files. Keep `assets/config.js` as supplied; it contains the public project URL and publishable key already configured for your Link41 project.
6. Wait for GitHub Pages to publish, then hard-refresh the site.

## Enable email accounts

In Supabase → Authentication → Providers → Email, make sure Email is enabled. For initial testing, you can turn off email confirmations under Authentication → Settings (wording may vary). For a public launch, keep email confirmation enabled and configure your site's URL and redirect URL in Authentication → URL Configuration:

- Site URL: `https://one4one141.github.io/link41/`
- Redirect URL: `https://one4one141.github.io/link41/**`

If confirmation is enabled, a new user must click the email confirmation link before signing in.

## What changes

- Anyone can visit the website and register.
- Creating, listing and deleting links requires a signed-in account.
- Each account can only list and manage links where `user_id` matches that account.
- Short links remain public and resolve without signing in.
- Existing links created before this migration remain active. They have no owner (`user_id` is NULL), so they won't appear in a customer's dashboard until assigned to an account by an administrator.

## Security notes

- The browser contains only the Supabase publishable key. Never put a service-role/secret key in GitHub.
- The Edge Function validates the caller's access token before performing account actions and uses the server-side service role only after validation.
- This is a functional account MVP, not yet ready for a large public launch. Add CAPTCHA, rate limiting, abuse reporting, malicious destination checks, and an admin moderation workflow before promoting it widely.
