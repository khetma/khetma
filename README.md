# ختمة (Khetma)

Read the whole Quran together, on behalf of someone you have lost. One person starts a khatma and shares a link. Each reader claims a part, reads it in the app, and marks it done. No account needed and no ads.

Arabic first, with English. Dark and light themes.

[![CI](../../actions/workflows/ci.yml/badge.svg)](../../actions/workflows/ci.yml) [![MIT licence](https://img.shields.io/badge/licence-MIT-1f4a38)](LICENSE)

![A khatma being read: each part shows who is reading it and what is left](docs/images/khatma.jpg)

![The start page in Arabic: write a name, and the link is ready](docs/images/start.jpg)

**Help is welcome:** code, translations, design, or a careful eye on the Arabic. Start with [CONTRIBUTING.md](CONTRIBUTING.md).

<p dir="rtl">اقرؤوا القرآن كاملًا معًا عن روح من فقدتم. يبدأ أحدكم الختمة ويرسل الرابط، ويحجز كل قارئ جزءًا ويقرؤه داخل التطبيق. مجانًا، بلا حساب ولا إعلانات. المشروع مفتوح المصدر، ومشاركتكم فيه مرحّب بها بالعربية أو الإنجليزية.</p>

## Run it

You need Node 24 or newer, and Docker.

```bash
cp .env.example .env.local
docker compose up -d
npm install
npm run db:migrate
npm run db:seed    # optional sample data; prints the links to open
npm run dev
```

## Check it

```bash
npm run type-check
npm run lint
TEST_DATABASE_URL=postgres://khatma:khatma@localhost:5433/khatma_test npm test
```

The database tests are skipped without `TEST_DATABASE_URL`. They empty the database they are given, so it must be a separate one with "test" in its name. To create it:

```bash
docker compose exec postgres createdb -U khatma khatma_test
DATABASE_URL=postgres://khatma:khatma@localhost:5433/khatma_test node scripts/migrate.mjs
```

## Deploy it

Build the `Dockerfile` and give it a Postgres database. It migrates the database on start and listens on port 3000. `/api/live` says whether the app runs, for the platform's health check; `/api/health` also checks the database, for monitoring. Set these variables (`.env.example` explains each one):

| Variable | |
|---|---|
| `DATABASE_URL` | required |
| `APP_URL` | required, for example `https://khetma.app`. The app refuses to start with a wrong one |
| `TRUSTED_PROXY_HOPS` | `1` behind Coolify or another single proxy, `2` with Cloudflare in front. A wrong value lets visitors dodge rate limits or share one |
| `DB_POOL_MAX` | optional, 10 by default: database connections per running copy |
| `CONTACT_EMAIL` | recommended; without it the contact and report links are hidden |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `AUTH_SECRET` | optional: sign-in with Google, so people find their khatmas on every device. Never change `AUTH_SECRET` |
| `ADMIN_EMAILS` | optional: who may approve khatmas for the public page. Without it there is no public page |
| `ALERT_WEBHOOK_URL` | recommended; a Slack or Discord webhook that is told when something breaks |
| `QF_CLIENT_ID`, `QF_CLIENT_SECRET` | optional; without them listening and the meaning of an ayah are hidden |

Also set `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` as a **build** variable (`openssl rand -base64 32`) and keep it the same. Pages that are open during an update then keep working. Without it they reload themselves once.

Follow [docs/launch.md](docs/launch.md) for backups, monitoring and the checks to do before opening the site to people.

## Look after it

```bash
npm run stats                    # khatmas, readers and parts read; nobody is tracked
npm run remove -- <link>         # shows what a reported page holds
npm run remove -- <link> --yes   # erases it for good
```

Whoever is in `ADMIN_EMAILS` can do the same at `/admin`, and take off a single reader's name there.

On the server, run `node scripts/stats.mjs` or `node scripts/remove.mjs` inside the container.

## How it works

- **Next.js** (App Router, server actions), **Tailwind**, **next-intl** and **Postgres** with plain SQL. No other services.
- **Claims** lock their rows in `lib/server/khatma.service.ts`, so two people can never hold the same part. A claim that runs out counts as open in every query, so there is no background job.
- **Identity** is a random secret in an HTTP-only cookie: one per reader, one per khatma for its organizer. The database holds only SHA-256 hashes. The organizer can copy a private link to manage the khatma from another device.
- **Another device:** WhatsApp opens links in a browser of its own, so a claim made there is unknown to Safari or Chrome. A reader can copy a private link that carries their claims in that one khatma to another browser. Each khatma has its own reader key, made from the browser's secret, so the link opens nothing else.
- **Accounts** are optional (`lib/server/session.ts`). An account stores the same keys the cookies would hold, encrypted with `AUTH_SECRET`, so every permission check stays the one above and a copy of the database opens nothing. Signing in moves this browser's keys into the account, and signing out leaves none behind.
- **Public page** (`/open`): private is the default. A creator asks, somebody in `ADMIN_EMAILS` answers at `/admin`, one by one or many at once. An answer counts only for the text that was read: correcting the name or prayer sends the khatma back to waiting.
- **Names** can be taken off: readers remove their own and can put it back, and the organizer can correct the name of the deceased, remove a reader's name (which that reader can't put back unless they claim the part again), or delete the khatma. Only whoever made the first khatma for a person can change that person's name, because anyone with the link can start the next one.
- **Several khatmas at once** can be read for one person (up to 20). Whoever made the first one can start another at any time, and anyone else once no part is left to claim. A khatma that was ever public shows strangers only other public ones.
- **Many visitors:** an open khatma page asks a tiny `/api/khatma/…/version` address every 30 seconds and reloads only when something changed. Rate limits are per network address and set high enough for a mosque or a mobile carrier behind one address. To grow, run more copies of the container; they share nothing but Postgres.
- **Search engines** get `/sitemap.xml`, `/robots.txt` and a share picture per language (`public/images/share-*.jpg`). Public pages are listed in `lib/server/seo.ts`.
- **Clean-up** happens while the site is used (`lib/server/housekeeping.ts`): names on claims that ran out go after 30 days, and khatmas nobody read a part of go after 90 days, or after their end date if that is later.
- **Links** carry a random 12-character id, because anyone with the link can see readers' names. Those pages ask search engines not to index them.
- **Photos** of the deceased are not offered for now. The unused `memorials.photo` column is there for the day they are.
- **Start page** drafts are kept in `design/home`. The app uses number 9.
- **Design:** [PRODUCT.md](PRODUCT.md) says who the app is for and what must stay true. [DESIGN.md](DESIGN.md) holds the colours, type and rules for new screens.

## Sources and licences

- **Quran text and page boundaries:** [Tanzil Project](https://tanzil.net), Uthmani text 1.1, [CC BY 3.0](https://tanzil.net/docs/text_license). The files in `data/quran` must stay exactly as published, and a test checks their hashes. Keep the credit and link in the app.
- **Recitation:** streamed from the [Quran Foundation](https://api-docs.quran.foundation) API under its [developer terms](https://api-docs.quran.foundation/legal/developer-terms/). Recordings are never copied or stored. Every deployment needs its own API account.
- **Fonts:** Amiri, Amiri Quran, Reem Kufi and IBM Plex Sans Arabic, SIL Open Font License.

The code is under the [MIT licence](LICENSE). The Quran text, recordings and fonts keep their own licences above. See [CONTRIBUTING.md](CONTRIBUTING.md) to help, [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) for how we treat each other, and [SECURITY.md](SECURITY.md) to report a security problem.
