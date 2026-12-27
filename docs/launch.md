# Before you open the site to people

The steps assume Coolify, but any server that runs Docker and Postgres works.

## 1. Server settings

1. Add a Postgres 17 database in Coolify, then the app from this repository's `Dockerfile`, on port 3000.
2. Set `DATABASE_URL` to the database's internal address.
3. Set `APP_URL` to `https://khetma.app`. If it is missing or wrong, the app stops at start and the log says why. Links, QR codes and cookies depend on it.
4. Set `TRUSTED_PROXY_HOPS`: `1` for Coolify alone, `2` with Cloudflare's proxy in front. If it is wrong, either everyone shares one abuse limit or anyone can avoid it.
5. Set `CONTACT_EMAIL` to an address made for this. It will be public.
6. Run `openssl rand -base64 32` once and save the result as the **build** variable `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY`. Keep it secret and never change it. People who are reading while you update the site then notice nothing.
7. Set the health check path to `/api/live`. Use `/api/health` only for monitoring (step 3): if the platform used it, a short database problem would take the whole site down.

The site tells browsers to use HTTPS on its address and every address under it, for two years. Make sure anything else under the same name has HTTPS too.

## 2. Backups

1. In Coolify, add an S3-compatible storage at a different company from your server.
2. Open the database, then **Backups**, then **+ Add**. Use `0 2 * * *` (every night at 2), turn on saving to S3, and keep 14 days. Deleted names stay in backups that long, which is what the privacy text means by "a limited time".
3. Run one backup now and check that the file is in the storage.
4. **Try restoring it.** A backup nobody has restored is only a hope. Download the file, then:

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

Create a "Backend/server" app at [dev-console.quran.foundation](https://dev-console.quran.foundation) and set `QF_CLIENT_ID` and `QF_CLIENT_SECRET`. The Listen button then appears. Play a page on a phone, and check that the highlighted verse follows the voice.

## 5. Test with real people

- [ ] One whole khatma with 5 to 10 relatives, at least one of them older, on iPhone and Android.
- [ ] Open the link from inside WhatsApp, claim a part, close WhatsApp, come back: the claim is still yours.
- [ ] In WhatsApp's browser, press "Continue on another device" at the bottom of the khatma, copy the link and open it in Safari or Chrome: your claim and page are there.
- [ ] Add the calendar reminder on an iPhone and on an Android phone.
- [ ] Correct the name, remove a reader's name, delete a test khatma.
- [ ] Press "Report this page" and check that the email reaches you.
- [ ] Go through starting, claiming and reading with VoiceOver on (Settings, Accessibility).
- [ ] Someone with knowledge of the Quran checks the page display, the prayers and the Arabic texts.

## 6. When it is live

- Add the site to [Google Search Console](https://search.google.com/search-console), confirm it through your domain's DNS, and submit `/sitemap.xml`.
- Send the link to yourself on WhatsApp and check the preview picture.
- Use `node scripts/stats.mjs` in the container to see how much it is used.

## 7. Making the repository public

- On GitHub, turn on private vulnerability reporting, secret scanning with push protection, and Dependabot alerts.
- Protect `main` so that changes need the CI check to pass.
