# Before you open the site to people

The steps assume Coolify, but any server that runs Docker and Postgres works.

## 1. Server settings

1. Add a **PostgreSQL 18** database in Coolify. Leave "Make it publicly available" off and copy its internal address.
2. Add the app from this repository: branch `main`, build pack **Dockerfile**, port `3000`, domain `https://khetma.app`. Leave the host port mapping and the container name empty, so an update can start the new copy before it stops the old one.
3. Turn **Auto deploy** off. Deploy by hand after the checks on GitHub are green.
4. Under **Environment variables**, set these. Coolify ticks **Build time** for every variable, which writes its value into the image: untick it for all of them.
   - `DATABASE_URL`: the database's internal address.
   - `APP_URL`: `https://khetma.app`. If it is missing or wrong, the app stops at start and the log says why. Links, QR codes and cookies depend on it.
   - `TRUSTED_PROXY_HOPS`: `1` for Coolify alone, `2` with Cloudflare's proxy in front. With `2`, step 2 below is needed too.
   - `CONTACT_EMAIL`: an address made for this. It will be public.
5. Run `openssl rand -base64 32` once and save the result as `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY`, the only one with **Build time** ticked. Keep it in your password manager and never change it. People who are reading while you update the site then notice nothing. Because the image was built with it, never push the image to a public registry.
6. Set the health check to `GET /api/live` on port `3000`, with a start period of 20 seconds. Use `/api/health` only for monitoring: if the platform used it, a short database problem would take the whole site down.
7. Deploy. The log lists each migration, then `database is up to date`. Lines that start with `[settings]` say what to look at again.

The site tells browsers to use HTTPS on its address and every address under it, for two years. Make sure anything else under the same name has HTTPS too.

## 2. Cloudflare in front

Skip this if the domain points straight at your server (the grey cloud, with `TRUSTED_PROXY_HOPS=1`).

1. Turn the proxy on (orange cloud) and set **SSL/TLS** to **Full (strict)**. Turn **Rocket Loader** and **Email Address Obfuscation** off: both change the pages, and the site's security rules block what they add.
2. Coolify's proxy (Traefik) throws away the visitor's address that Cloudflare sends, unless it is told to trust Cloudflare. Without this step everyone in the world shares one abuse limit, and a few busy families would lock out the rest. In **Servers**, **Proxy**, add these two lines to `command:` and restart the proxy:

```yaml
- '--entrypoints.http.forwardedHeaders.trustedIPs=173.245.48.0/20,103.21.244.0/22,103.22.200.0/22,103.31.4.0/22,141.101.64.0/18,108.162.192.0/18,190.93.240.0/20,188.114.96.0/20,197.234.240.0/22,198.41.128.0/17,162.158.0.0/15,104.16.0.0/13,104.24.0.0/14,172.64.0.0/13,131.0.72.0/22,2400:cb00::/32,2606:4700::/32,2803:f800::/32,2405:b500::/32,2405:8100::/32,2a06:98c0::/29,2c0f:f248::/32'
- '--entrypoints.https.forwardedHeaders.trustedIPs=173.245.48.0/20,103.21.244.0/22,103.22.200.0/22,103.31.4.0/22,141.101.64.0/18,108.162.192.0/18,190.93.240.0/20,188.114.96.0/20,197.234.240.0/22,198.41.128.0/17,162.158.0.0/15,104.16.0.0/13,104.24.0.0/14,172.64.0.0/13,131.0.72.0/22,2400:cb00::/32,2606:4700::/32,2803:f800::/32,2405:b500::/32,2405:8100::/32,2a06:98c0::/29,2c0f:f248::/32'
```

   The list comes from [cloudflare.com/ips](https://www.cloudflare.com/ips/). Never use `forwardedHeaders.insecure`: anyone could then invent an address.
3. Let only those addresses reach ports 80 and 443 in your server's firewall. Otherwise somebody who finds the server's own address goes around Cloudflare.
4. Check it: start one khatma from your Wi-Fi and one from mobile data, then run this in the database. It must show at least two rows.

```sql
SELECT hits, expires_at FROM rate_limits ORDER BY expires_at DESC LIMIT 5;
```

## 3. Backups

1. In Coolify, add an S3-compatible storage at a different company from your server.
2. Open the database, then **Backups**, then **+ Add**. Use `0 2 * * *` (every night at 2), turn on saving to S3, turn "all databases" off, and write 14 days in both places it asks, for the server and for S3. The privacy policy promises that deleted names are gone from the backups after 14 days.
3. Run one backup now and check that the file is in the storage.
4. **Try restoring it.** A backup nobody has restored is only a hope. Download the file, then, with the Postgres 18 tools:

```bash
createdb khatma_restore
pg_restore --exit-on-error --no-owner --no-acl --dbname=khatma_restore backup.dmp
psql khatma_restore -c "SELECT count(*) FROM khatmas"
dropdb khatma_restore
```

Add your server's host and user to each command. Try it again every few months.

Accounts in a restored database open only with the same `AUTH_SECRET`, so keep a copy of it somewhere other than the server.

## 4. Know when it breaks

1. Create a webhook in a Slack or Discord channel you read, and set it as `ALERT_WEBHOOK_URL`. Errors arrive there, and the same problem at most every ten minutes. They never include names or khatma links.
2. Add an uptime monitor (UptimeRobot, Better Stack or similar) for `https://khetma.app/api/health`, every five minutes. It also notices when the database is down, which the webhook may not.
3. Ask for a message when the server's disk is more than 80% full. A full disk stops the database.

## 5. Recitation

Before they give production keys, Quran Foundation asks for a public privacy policy and terms of use. `/en/privacy` and `/en/about` are there for that: read both first, and add who runs your site if they ask for it.

Create a "Backend/server" app at [dev-console.quran.foundation](https://dev-console.quran.foundation) and set `QF_CLIENT_ID` and `QF_CLIENT_SECRET`. Use the production keys with `QF_ENV=production`: the pre-live ones only have surahs 1 and 2 and two reciters. The Listen button, the choice of reciter and the meaning of each ayah then appear. On a phone, press an ayah, listen from it, and check that the highlight follows the voice. Look at one Arabic meaning too: it should come from al-Muyassar.

## 6. Sign-in with Google and the public page

Both are optional. Do this once the domain works.

1. Open [console.cloud.google.com](https://console.cloud.google.com), create a project, and open **Google Auth Platform**.
2. Under **Branding**, fill in the site's name, your contact email, `https://khetma.app` as the home page and `https://khetma.app/en/privacy` as the privacy policy.
3. Under **Audience**, choose **External** and publish the app. While it is in testing, only people you list can sign in.
4. Under **Clients**, create a **Web application** with exactly this redirect address: `https://khetma.app/api/auth/google/callback`. To try it on your own computer, add `http://localhost:3100/api/auth/google/callback` as a second one (the port is the one in `APP_URL`).
5. Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` from there, and `AUTH_SECRET` from `openssl rand -base64 32`. Keep `AUTH_SECRET` in your password manager as well: if it is lost or changed, accounts forget their khatmas.
6. Set `ADMIN_EMAILS` to your own Google address. The page of open khatmas then exists, and **My khatmas** shows you **Approve khatmas** once you are signed in. Turn on two-step verification for that Google account.

With `ALERT_WEBHOOK_URL` set, you get a message when a khatma is waiting, at most once an hour. Readers can add their names after you approve a khatma, so look at the public ones now and then too.

## 7. Test with real people

- [ ] One whole khatma with 5 to 10 relatives, at least one of them older, on iPhone and Android.
- [ ] Open the link from inside WhatsApp, claim a part, close WhatsApp, come back: the claim is still yours.
- [ ] In WhatsApp's browser, press "Continue on another device" at the bottom of the khatma, copy the link and open it in Safari or Chrome: your claim and page are there.
- [ ] Add the calendar reminder on an iPhone and on an Android phone.
- [ ] Correct the name, remove a reader's name, delete a test khatma.
- [ ] Press "Report this page" and check that the email reaches you.
- [ ] Go through starting, claiming and reading with VoiceOver on (Settings, Accessibility).
- [ ] Someone with knowledge of the Quran checks the page display, the prayers and the Arabic texts.

- [ ] Sign in with Google on a phone and on a computer: the same khatmas are in **My khatmas**. Try it from inside WhatsApp too.

## 8. When it is live

- When a report arrives, open **My khatmas**, **Approve khatmas**, and paste its link under **Remove a page or a name**. This needs sign-in with Google and `ADMIN_EMAILS` (part 6). Without them, use `node scripts/remove.mjs` in the container.

- Add the site to [Google Search Console](https://search.google.com/search-console), confirm it through your domain's DNS, and submit `/sitemap.xml`.
- Send the link to yourself on WhatsApp and check the preview picture.
- Use `node scripts/stats.mjs` in the container to see how much it is used.

## 9. If you run your own copy of the repository

- On GitHub, turn on private vulnerability reporting, secret scanning with push protection, and Dependabot alerts.
- Protect `main` so that changes need a review and the CI checks to pass.
- Put your own account in `.github/CODEOWNERS`: that is who gets asked to review changes.
