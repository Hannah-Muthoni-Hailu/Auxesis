# Putting the Auxesis site online with Cloudflare

The website and its API both run on Cloudflare, so there is nothing else to pay for or log in to. The site is the
built files, the API is a Worker (`worker/`), and the data lives in a D1 database. Allow about 30 minutes the first time.

Cloudflare sometimes renames menu items. If something here does not match your screen, tell Claude what you see.

## What you need first

- The project folder on your computer, with `npm install` already run.
- Node.js (it is installed, since `npm run dev` works).
- On Windows, use **Command Prompt** for every command below (not PowerShell), or type `npm.cmd` and `npx.cmd`.

## Part 1: Create a Cloudflare account (5 minutes)

1. Go to **dash.cloudflare.com/sign-up** and sign up with your email and a strong password.
2. Open the confirmation email and click the link.

## Part 2: Create the database (5 minutes, once)

1. Log in to Cloudflare from the terminal:
   ```
   npx wrangler login
   ```
   A browser tab opens. Click **Allow**.
2. Create the database:
   ```
   npx wrangler d1 create auxesis
   ```
   If it says a database with that name already exists, that is fine: run `npx wrangler d1 list` instead.
3. Copy the id (`uuid`) of the `auxesis` database, or the `database_id` that `create` printed, into `wrangler.jsonc`, replacing the old value.

## Part 3: First deploy (10 minutes)

1. Build, set up the database tables, and publish, all in one:
   ```
   npm run deploy
   ```
   The first time, Cloudflare may ask you to choose a name for your free address area. Pick something short.
   It prints your live address, which looks like `https://auxesis.YOURNAME.workers.dev`.
2. Create your own staff login on the live site (it asks for a password, which is not shown as you type):
   ```
   npm run staff:remote -- you@example.com
   ```
3. Optional: add sample farms and batches. Skip this if you want to start with an empty tracker.
   ```
   npm run db:seed:remote
   ```
4. Open your live address and sign in at `/auth`.

## Part 4: Check the live site

- [ ] Home, Produce and Blog pages load. Refreshing `/produce` still works (not an error page).
- [ ] **Farm Tracker** loads (empty if you skipped the sample data).
- [ ] Sign in as yourself. Open **My batches > Farms & farmers** and add a farm.
- [ ] Open **My batches > Accounts**, create a test farmer for that farm, and note the temporary password.
- [ ] In a private window, sign in as that farmer. Add a batch, move it one stage, then check it shows on the tracker.
- [ ] As the farmer, confirm there is no delete button and no Accounts or Farms page.
- [ ] Look up the batch's code at `/traceability`.
- [ ] Send a test quote request at `/quote` and a test farmer registration at `/work-with-us`. Check both appear under **My batches**, then delete them.
- [ ] Delete the test farmer and test batch.

## Part 5: Your own domain

Until you have a domain, the `workers.dev` address works fine.

1. **Buy a domain**, for example `auxesisproduce.co.ke`, from any KeNIC-accredited registrar. Compare the renewal price, not only the first-year price.
2. **Add the domain to Cloudflare**: in the dashboard choose **Add a domain**, enter it, and pick the **Free** plan.
3. Cloudflare shows two **nameservers**. Log in to your registrar and replace the domain's nameservers with those two. This can take from a few minutes to a day.
4. When Cloudflare says the domain is active, open **Workers & Pages**, click your `auxesis` project, then **Settings > Domains & Routes > Add > Custom domain**. Add both `yourdomain` and `www.yourdomain`.
5. Tell the site its address. Put this in `.env` (no slash at the end), then run `npm run deploy` again:
   ```
   VITE_SITE_URL=https://auxesisproduce.co.ke
   ```
   This turns on the sharing preview, sitemap and Google business details.

## Part 6: Avoid annoying "are you human?" checks

In the Cloudflare dashboard, open your domain, then **Security > Settings**: set **Security level** to **Low** and make sure **Bot Fight Mode** is **off**.

## Part 7: Updating the site later

- **From your computer:** run `npm run deploy`. It also applies any new database changes from `migrations/`.
- **Automatically when you save in Page CMS or push to GitHub:** in the Worker's **Settings > Build**, connect the GitHub repository and set
  - Build command: `npm run build`
  - Deploy command: `npm run db:migrate:remote && npx wrangler deploy`
  - Build variable (under Build > Variables, not the runtime Variables panel): `VITE_SITE_URL` with your address.

  Cloudflare must be allowed to run these commands for your account, which the connection setup walks you through.

## Everyday jobs

- **A farmer needs an account:** sign in, **My batches > Accounts > Create account**. Pass on the temporary password yourself.
- **A farmer forgot their password:** **Accounts > New password**. No email is sent.
- **Sign-in codes:** anyone can turn them on at the bottom of their portal page (an authenticator app, plus 10 recovery codes). Staff are strongly encouraged to.
- **Someone lost their phone and recovery codes:** another staff member opens **Accounts > Reset codes** next to their name. They are signed out, and can turn codes on again after signing in.
- **The only staff account lost its phone and recovery codes:** run this from the project folder, then sign in with the password alone:
  `npx wrangler d1 execute auxesis --remote --command "update users set totp_secret = null, totp_pending = null, totp_last_step = 0 where email = 'you@example.com'"`
- **Make another staff member:** **Accounts > Create account**, tick *Auxesis staff*.
- **Back up the database:** `npm run db:backup` saves a copy to the `backups` folder (never committed). It holds names, phone numbers and password hashes, so keep it private. Do this before any big change.
- **Undo a mistake in the live data:** Cloudflare keeps 30 days of history. `npx wrangler d1 time-travel info auxesis` shows the current point; `npx wrangler d1 time-travel restore auxesis --timestamp=2026-12-11T08:00:00Z` rolls the whole database back to that time (and replaces everything since, so back up first).
- **Look at the live data directly:** `npx wrangler d1 execute auxesis --remote --command "select * from farms"`.

## Troubleshooting

- **"The database is not set up yet" when deploying.** Do Part 2 and put the database id in `wrangler.jsonc`.
- **Sign-in says "Too many sign-in attempts".** Someone guessed wrongly 8 times for that email. Wait 15 minutes.
- **The tracker says it could not load.** Open `/api/batches` on your live address. If it shows an error, run `npm run db:migrate:remote` and check the Worker's **Logs** in the dashboard.
- **Refreshing a page like `/produce` shows an error.** Check that `wrangler.jsonc` still has `not_found_handling` set to `single-page-application`, then redeploy.
- **"Running scripts is disabled" in PowerShell.** Use Command Prompt instead.
- **The login browser tab does not open.** Copy the link `wrangler login` prints into your browser by hand.

## What this setup includes

- Free hosting with no pause for inactivity, and no monthly cap on static traffic (check Cloudflare's current free plan terms).
- Page refresh and direct links work on every page.
- Passwords stored as salted PBKDF2 hashes; sign-in cookies the page's JavaScript cannot read; guess limits on sign-in and on public forms.
