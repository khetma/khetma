# Before you open the site to people

The steps assume Coolify, but any server that runs Docker and Postgres works.

## 1. Server settings

1. Add a Postgres 18 database in Coolify, then the app from this repository's `Dockerfile`, on port 3000.
2. Set `DATABASE_URL` to the database's internal address.
3. Set `APP_URL` to `https://khetma.app`. If it is missing or wrong, the app stops at start and the log says why. Links, QR codes and cookies depend on it.
4. Set `TRUSTED_PROXY_HOPS`: `1` for Coolify alone, `2` with Cloudflare's proxy in front. If it is wrong, either everyone shares one abuse limit or anyone can avoid it.
5. Set `CONTACT_EMAIL` to an address made for this. It will be public.
6. Run `openssl rand -base64 32` once and save the result as the **build** variable `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY`. Keep it secret and never change it. People who are reading while you update the site then notice nothing.
7. Set the health check path to `/api/live`. Use `/api/health` only for monitoring (step 3): if the platform used it, a short database problem would take the whole site down.

The site tells browsers to use HTTPS on its address and every address under it, for two years. Make sure anything else under the same name has HTTPS too.

## 2. Backups

1. In Coolify, add an S3-compatible storage at a different company from your server.
2. Open the database, then **Backups**, then **+ Add**. Use `0 2 * * *` (every night at 2), turn on saving to S3, and keep 14 days. Deleted names stay in backups that long, which is what the privacy policy (`/en/privacy`) means by "a limited time".
3. Run one backup now and check that the file is in the storage.
4. **Try restoring it.** A backup nobody has restored is only a hope. Download the file, then, with the Postgres 18 tools:

```bash
createdb khatma_restore
pg_restore --exit-on-error --no-owner --no-acl --dbname=khatma_restore backup.dmp
psql khatma_restore -c "SELECT count(*) FROM khatmas"
dropdb khatma_restore
```

Add your server's host and user to each command. Try it again every few months.

## 3. Know when it breaks

1. Create a webhook in a Slack or Discord channel you read, and set it as `ALERT_WEBHOOK_URL`. Errors arrive there, one message at most every ten minutes. They never include names or khatma links.
2. Add an uptime monitor (UptimeRobot, Better Stack or similar) for `https://khetma.app/api/health`, every five minutes. It also notices when the database is down, which the webhook may not.

## 4. Recitation

Create a "Backend/server" app at [dev-console.quran.foundation](https://dev-console.quran.foundation) and set `QF_CLIENT_ID` and `QF_CLIENT_SECRET`. Use the production keys with `QF_ENV=production`: the pre-live ones only have surahs 1 and 2 and two reciters. The Listen button, the choice of reciter and the meaning of each ayah then appear. On a phone, press an ayah, listen from it, and check that the highlight follows the voice. Look at one Arabic meaning too: it should come from al-Muyassar.

## 5. Sign-in with Google and the public page

Both are optional. Do this once the domain works.

1. Open [console.cloud.google.com](https://console.cloud.google.com), create a project, and open **Google Auth Platform**.
2. Under **Branding**, fill in the site's name, your contact email, `https://khetma.app` as the home page and `https://khetma.app/en/privacy` as the privacy policy.
3. Under **Audience**, choose **External** and publish the app. While it is in testing, only people you list can sign in.
4. Under **Clients**, create a **Web application** with exactly this redirect address: `https://khetma.app/api/auth/google/callback`. To try it on your own computer, add `http://localhost:3100/api/auth/google/callback` as a second one (the port is the one in `APP_URL`).
5. Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` from there, and `AUTH_SECRET` from `openssl rand -base64 32`. Keep `AUTH_SECRET` in your password manager as well: if it is lost or changed, accounts forget their khatmas.
6. Set `ADMIN_EMAILS` to your own Google address. The page of open khatmas then exists, and **My khatmas** shows you **Approve khatmas** once you are signed in. Turn on two-step verification for that Google account.

With `ALERT_WEBHOOK_URL` set, you get a message when a khatma is waiting, at most once an hour. Readers can add their names after you approve a khatma, so look at the public ones now and then too.

## 6. Test with real people

- [ ] One whole khatma with 5 to 10 relatives, at least one of them older, on iPhone and Android.
- [ ] Open the link from inside WhatsApp, claim a part, close WhatsApp, come back: the claim is still yours.
- [ ] In WhatsApp's browser, press "Continue on another device" at the bottom of the khatma, copy the link and open it in Safari or Chrome: your claim and page are there.
- [ ] Add the calendar reminder on an iPhone and on an Android phone.
- [ ] Correct the name, remove a reader's name, delete a test khatma.
- [ ] Press "Report this page" and check that the email reaches you.
- [ ] Go through starting, claiming and reading with VoiceOver on (Settings, Accessibility).
- [ ] Someone with knowledge of the Quran checks the page display, the prayers and the Arabic texts.

- [ ] Sign in with Google on a phone and on a computer: the same khatmas are in **My khatmas**. Try it from inside WhatsApp too.

## 7. When it is live

- Add the site to [Google Search Console](https://search.google.com/search-console), confirm it through your domain's DNS, and submit `/sitemap.xml`.
- Send the link to yourself on WhatsApp and check the preview picture.
- Use `node scripts/stats.mjs` in the container to see how much it is used.

## 8. If you run your own copy of the repository

- On GitHub, turn on private vulnerability reporting, secret scanning with push protection, and Dependabot alerts.
- Protect `main` so that changes need a review and the CI checks to pass.
- Add a `.github/CODEOWNERS` file that names who reviews changes.
