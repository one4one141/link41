# Link41 — URL shortener

A GitHub Pages frontend with Supabase Edge Function backend. The first release includes public link creation, custom slugs, browser-local link management, click counts and QR downloads.

## Important architecture note
GitHub Pages is static hosting. Link41 uses a GitHub Pages `404.html` fallback to resolve `/link41/s/{slug}` links, and a Supabase Edge Function to look up destinations and record clicks. The example assumes the repository is named `link41` and the Pages URL is `https://YOUR-GITHUB-USERNAME.github.io/link41`.

## 1. Create the Supabase backend
1. Create a Supabase project (or use a separate project dedicated to Link41).
2. Open **SQL Editor** and run all of `supabase/schema.sql`.
3. In your terminal, install the Supabase CLI and sign in: `supabase login`.
4. From this project folder, link your project: `supabase link --project-ref YOUR_PROJECT_REF`.
5. Deploy: `supabase functions deploy link41-api --no-verify-jwt`.
6. In Supabase → Project Settings → API, copy the Project URL and the `anon` / publishable key.
7. Put those two values into `assets/config.js`. Do not put the service-role key in the website.

The Edge Function uses the Supabase service-role key from its server environment. Never expose that key in GitHub files.

## 2. Publish on GitHub Pages
1. Create a new public GitHub repository named `link41`.
2. Upload the contents of this folder to the repository root (not the enclosing `link41` folder).
3. Confirm `assets/config.js` has your Supabase URL and anon key.
4. In repository Settings → Pages, select **Deploy from a branch**, branch `main`, folder `/ (root)`, then Save.
5. Wait for GitHub Pages to publish. Your site should be `https://YOUR-GITHUB-USERNAME.github.io/link41/`.

If you choose a repository name other than `link41`, change `BASE_PATH` in `assets/config.js` and the two `/link41/assets/...` paths in `404.html` to match it.

## 3. Test
- Open the homepage and create a short link.
- Open the short URL in a private/incognito window. It should redirect to the destination.
- Check the link's click count under Analytics.

## Current MVP limitations
- Anyone can create links; there is no account system or per-user ownership yet.
- The dashboard's saved-link list is stored in the current browser only. Clearing browser data or using another device will not carry that list across.
- Analytics currently provide total clicks, not unique visitors, country/device breakdowns or referrer reports.
- This public MVP does not yet include CAPTCHA or rate limiting. Before promoting it widely, add abuse protection and a reporting/disable workflow.
- Browser privacy settings may restrict clipboard access except on HTTPS (GitHub Pages is HTTPS).

## Suggested next release
Add abuse controls (rate limits/CAPTCHA), link reporting and admin moderation, then accounts and cross-device dashboards.
