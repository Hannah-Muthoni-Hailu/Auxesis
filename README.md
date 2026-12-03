# Auxesis Fresh Produce

Website and farmer portal for Auxesis Fresh Produce: React, TypeScript, Vite and Tailwind CSS, with the API and database on Cloudflare (a Worker and D1).

- **Public visitors** can browse the site and the live farm tracker.
- **Farmers** sign in to add batches and move them from planting to market, for their own farm only.
- **Auxesis staff** can manage every farm and batch, and create farmer accounts and link them to farms.
- **Blog posts** are written in Page CMS (see `.pages.yml`) and saved as files in `content/blog/`.

There is no public sign-up. Accounts are created by Auxesis, in the portal under **Accounts**.

## Run it on your computer

You need **Node.js 20.19 or newer** (22 works too). Check with `node -v`.

On Windows, if PowerShell blocks `npm`, use Command Prompt instead, or type `npm.cmd` in place of `npm`.

1. Open a terminal in this folder and run `npm install` (once).
2. Set up the local database (once): `npm run db:migrate:local`, then optionally `npm run db:seed:local` for sample farms and batches.
3. Create your own staff login (once): `npm run staff:local -- you@example.com`. It asks for a password.
4. Start the API in one terminal: `npm run dev:api`. Start the site in another: `npm run dev`, then open the address it prints (usually http://localhost:5173). The site forwards `/api` to the API.

`.env` is optional now: copy `.env.example` only if you want to set `VITE_SITE_URL`.

Other commands: `npm test` (runs the automated tests), `npm run build` (checks the code and makes the production files in `dist/`), `npm run lint`.

## How it fits together

- `worker/` is the API: sign-in, and every rule about who may read or change what. It is the only code that touches the database.
- `migrations/` is the database layout (Cloudflare D1, which is SQLite). Add a new numbered file for each change; `npm run deploy` applies new ones automatically.
- `db/seed.sql` is optional sample data. It is never applied automatically.
- Passwords are stored as PBKDF2 hashes. Sign-in lasts 30 days in a cookie the page's JavaScript cannot read. Repeated wrong passwords lock sign-in for 15 minutes, and public forms are limited to 10 a connection an hour.
- `npm test` runs the real migrations and API rules against an in-memory database (`worker/api.test.ts`).

## Adding a farmer

1. Sign in to the site and open **My batches > Farms & farmers**. Add the farm if it is not listed yet.
2. Open **My batches > Accounts** and press **Create account**. Type the farmer's email, choose their farm, and keep the suggested temporary password.
3. The password is shown once. Give the farmer their email and that password (by phone or WhatsApp). They sign in from the **Sign in** link and can change it under **Change my password**.
4. If a farmer forgets their password, press **New password** next to their account. They are signed out everywhere and you pass on the new one. No email is involved.

A farmer can add and update batches only on the farm(s) they are linked to. They cannot delete batches or see other farms' controls. Staff can do everything.

## Quote requests

Visitors fill in the form at `/quote` (also linked from Produce, Contact and the footer; each produce card pre-selects its crop). Requests are saved in the database (`enquiries`).

## Farm tracker, batch lookup and farmer registration

The tracker at `/traceability` has a stage pipeline (tap a stage to filter) and a **Trace a batch** box: type a batch code, or open `/traceability?code=AUX-KAR-001`, to see the farm, block, and the date the batch reached each stage. Dates are recorded automatically by the API whenever a batch changes stage.

Farmers register at `/work-with-us`. Registrations are saved to `farmer_registrations`; staff read them in **My batches > Farmer registrations**, with Call, WhatsApp and Delete buttons.

Staff read quote enquiries in **My batches > Quote enquiries**, where each request has Call and WhatsApp buttons and a Delete button. Only staff can read or delete enquiries; visitors can only add one. A hidden bot-trap field stops most spam. If spam ever gets through, tell us and we will add a stronger check.

## Putting it online

See `DEPLOY.md` for the step-by-step Cloudflare guide. In short: `npx wrangler login` once, then `npm run deploy` each time.

## Search and sharing settings

Each page sets its own browser-tab title and search description (the `usePageMeta` line at the top of each page file). Sign-in and portal pages ask search engines to skip them. When the site goes live, set `VITE_SITE_URL` (for example `https://www.auxesisproduce.co.ke`) where the site is built; the build then writes `sitemap.xml`, `robots.txt` and the business details search engines read, and the WhatsApp/Facebook sharing preview works. The sharing picture is `public/og-image.png` (1200 x 630); replace it with a photo whenever you like.

## Where things are

| What | Where |
|---|---|
| Phone, email, addresses, opening hours | `src/config/site.ts` |
| The 9 produce lines (text, pack sizes, growing method) | `src/data/products.ts` |
| FAQ questions and answers | `src/data/faq.ts` |
| Pages | `src/pages/` (farmer and staff screens in `src/pages/portal/`) |
| Header, footer, batch form, shared pieces | `src/components/` |
| Sign-in screens and state | `src/auth/` |
| The API: sign-in, access rules, endpoints | `worker/` |
| Blog posts and their Page CMS settings | `content/blog/`, `.pages.yml` |
| Colours and fonts | `src/index.css` |
| Database layout and sample data | `migrations/`, `db/seed.sql` |
| Automated tests | `*.test.ts` and `*.test.tsx` files next to the code they test |

## Photos

Add your own pictures and they appear automatically:
- Hero background: `public/images/hero.jpg`
- Produce cards: `public/images/produce/<name>.jpg`, for example `red-capsicum.jpg`, `local-cucumber.jpg`, `english-cucumber.jpg`, `yellow-capsicum.jpg`, `chillies.jpg`, `butternuts.jpg`, `broccoli.jpg`, `cauliflower.jpg`, `zucchini.jpg`
- Greenhouse gallery on the Produce page: `public/images/greenhouse/1.jpg` to `4.jpg`

## Status

Built: layout, Home, Produce, Farm Tracker, About, FAQ, Contact, quote enquiry form and staff inbox, sign-in, farmer portal, staff farm and account management, blog.
Ready to deploy: see `DEPLOY.md`.

## Languages (English / Kiswahili)

The EN / SW switch in the header translates every public page. Texts are keyed by their English wording,
so pages call `t('English text')`, and the Swahili is in `src/i18n/sw.ts`. A text with no Swahili entry
shows in English. Texts in `{braces}` are filled in by the page, so keep them as they are.

- To change a Swahili wording, edit its line in `src/i18n/sw.ts`.
- To add text to a page, wrap it in `t()` and add the Swahili line. `src/i18n/coverage.test.tsx` renders
  every public page in Swahili and fails if any text has no translation.
- Not translated on purpose: the staff portal, text typed into the database (farm names, notes, counties),
  the WhatsApp pre-filled message, and the static meta tags in `index.html`.
- The Swahili has not been reviewed by a native speaker yet. Have someone check it before launch,
  especially the FAQ, payment and fee wording.
