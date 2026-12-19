# Deploy notes

The app runs from `deploy/docker-compose.app.yml` (see the comment at its top). This file covers automatic deploys,
email and the admin panel.

## Automatic deploys

Every push to `main` runs CI on GitHub (`.github/workflows/ci.yml`: typecheck, lint, tests). On the server a
systemd timer runs `deploy/autodeploy/autodeploy.sh` every minute:

- no new commit on `main`: it does nothing;
- a new commit whose CI is still running: it waits for the next minute;
- CI failed: it skips that commit;
- CI passed: it pulls, rebuilds the app and checks that https://ttprep.si answers. If the build or the check fails,
  it goes back to the previous code and image.

Install or update it on the server (after `git pull` in `/opt/toptierprep/app`):

```sh
install -m 755 deploy/autodeploy/autodeploy.sh /opt/toptierprep/autodeploy.sh
install -m 644 deploy/autodeploy/toptierprep-autodeploy.{service,timer} /etc/systemd/system/
systemctl daemon-reload && systemctl enable --now toptierprep-autodeploy.timer
```

Log: `/var/log/toptierprep-deploy.log`. Status: `systemctl list-timers toptierprep-autodeploy.timer`.
Pause it: `systemctl stop toptierprep-autodeploy.timer`.

## Email

Two kinds of mail leave from our domain, through **one SMTP account** of any provider (Resend, Brevo, Postmark,
Amazon SES, Namecheap Private Email and others all speak SMTP):

| Mail | Sent by | Text and look |
|---|---|---|
| Confirm email, reset password, magic link, email change, invite, reauthentication | Supabase Auth (GoTrue) | `public/email/*.html`, built from `src/emails/auth.ts` |
| Deadline reminders (30, 14, 7, 3 and 1 days before) and the weekly plan email | The app (`src/lib/email`) | `src/emails/reminder.ts`, `src/emails/digest.ts` |
| Welcome email, once per new account | The app (`src/services/welcome.ts`) | `src/emails/welcome.ts` |

Reminders are opt-in (`email_preferences`, migration `0009_email.sql`) and go only to real accounts whose address
was proven: the student opened a link we sent to it (sign-up confirmation, or the email-change link a demo account
gets when it signs up), or Google checked it (`src/logic/email-trust.ts`). An account the sign-in server confirmed
without a link (while `MAILER_AUTOCONFIRM` is on) never gets reminder mail, and while GoTrue still reports
`mailer_autoconfirm: true` the run sends nothing at all (logged as `skipped`, `error_code = 'autoconfirm_on'`).
Without `SMTP_HOST` nothing is sent either: due reminders are logged as `skipped` and go out once email works.

The welcome email follows the same address rule. It goes out once per account (key `welcome:<user id>` in
`email_log`), only within 24 hours of the confirmation, and is queued from `/auth/confirm` (password sign-ups and guests
that sign up, after they open the link) and `/auth/callback` (Google). A send that fails for a reason that may pass
(for example a wrong SMTP password) is tried again on a later sign-in within those 24 hours, at most 3 times in all.
It needs migration `0010_welcome_email.sql`: without it every welcome is refused by the database (check violation
`23514`), nothing is sent and the only trace is a `[welcome] not sent` line in the app log.

### Order of the steps

1. Apply `supabase/migrations/0009_email.sql` (step 0 below).
2. Apply `supabase/migrations/0010_welcome_email.sql` (step 0 below). Auto-deploy does not run migrations.
3. DNS for the domain (step 1), until the provider shows the domain as verified.
4. GoTrue: real SMTP, the templates, and `GOTRUE_MAILER_AUTOCONFIRM=false` (step 3). Sign up once with a real inbox
   and check that the confirmation and reset emails arrive and their links work.
5. Only then the app's `SMTP_*`, `SITE_URL` and `CRON_SECRET` (step 2), and `up -d` again.

### 0. Database

Apply `0009_email.sql` once, as the `postgres` role, the same way as 0001-0008 (for example through the SSH tunnel:
`psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/migrations/0009_email.sql`). It adds `email_preferences`,
`email_log` and `public.forget_deleted_auth_users()`. That function removes GoTrue's audit-log rows (they hold the
email and IP address of every sign-in) of users who no longer exist; "Delete my account" calls it, and the migration
runs it once for the users deleted before. It needs `postgres` to be allowed to delete from `auth.audit_log_entries`
(true on this server). Check afterwards:

```sql
select to_regclass('public.email_preferences'), to_regclass('public.email_log'),
       has_function_privilege('authenticated', 'public.forget_deleted_auth_users()', 'execute');  -- false
```

Then apply `0010_welcome_email.sql` once, the same way. It lets `email_log` hold the welcome email (kind `welcome`):

```sh
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/migrations/0010_welcome_email.sql
```

Check afterwards; the answer must include `'welcome'`:

```sql
select pg_get_constraintdef(oid) from pg_constraint where conname = 'email_log_kind_check';
```

### 1. DNS for the sending domain

The provider shows the exact values after you add the domain. In general:

| Record | Name | Value |
|---|---|---|
| SPF (TXT) | the domain, or the provider's bounce subdomain | `v=spf1 include:<provider> ~all`. Only one SPF record per name: merge `include:`s |
| DKIM (TXT or CNAME) | `<selector>._domainkey` | the key the provider gives |
| Bounce / MAIL FROM (MX + TXT, or CNAME) | e.g. `send` or `bounces` | from the provider, so SPF aligns with our domain |
| DMARC (TXT) | `_dmarc` | start with `v=DMARC1; p=none; rua=mailto:<a real inbox>`; move to `p=quarantine` after a clean week |
| MX | the domain | only if `EMAIL_REPLY_TO` is an address on our domain (a real inbox) |

Gmail and Yahoo also want a one-click unsubscribe on reminder mail: we send `List-Unsubscribe` and
`List-Unsubscribe-Post` headers that point at `/unsubscribe/one-click`.

### 2. The app (`/opt/toptierprep/app.env`)

```sh
SMTP_HOST=smtp.<provider>      # empty = email off
SMTP_PORT=587                  # 465 = TLS from the start
SMTP_USER=...
SMTP_PASS=...
EMAIL_FROM=TopTierPrep AI <noreply@ttprep.si>
EMAIL_REPLY_TO=                # optional, a real inbox
EMAIL_LOGO_URL=                # optional, an https PNG
SITE_URL=https://ttprep.si     # links in emails; required for the cron run in production
CRON_SECRET=                   # openssl rand -hex 32; empty = the reminders-cron service only sleeps
```

`SITE_URL` must be set in production: reset links and the cron run use it, and without it "Forgot your password?"
shows a plain error instead of trusting the request's Host headers.

Then `docker compose --env-file /opt/toptierprep/app.env -f deploy/docker-compose.app.yml up -d --build`.
The app listens on `127.0.0.1:3100` only; nginx is the way in (`deploy/nginx-toptierprep.conf`, which also sets
`X-Forwarded-Host`, so reload nginx after copying the new file).
The `reminders-cron` service posts to `http://web:3000/api/cron/reminders` every day at 08:00 Tashkent time.
Run it by hand once to check (the answer has counts only):

```sh
docker compose --env-file /opt/toptierprep/app.env -f deploy/docker-compose.app.yml exec reminders-cron \
  sh -c 'wget -q -O - --header "Authorization: Bearer $CRON_SECRET" --post-data "" http://web:3000/api/cron/reminders'
# {"success":true,"data":{"checked":1,"sent":1,"skipped":0,"failed":0},"error":null}
```

Without the compose service, a host crontab line does the same (the server clock is UTC):

```cron
0 3 * * * curl -fsS -m 900 -X POST -H "Authorization: Bearer $(grep ^CRON_SECRET= /opt/toptierprep/app.env | cut -d= -f2-)" http://127.0.0.1:3100/api/cron/reminders
```

### 3. Supabase Auth (GoTrue) on the server

In the Supabase docker `.env` (or the `auth` service environment). The names in brackets are the matching
variables of the stock Supabase `docker/.env`.

```sh
GOTRUE_SITE_URL=https://ttprep.si                         # [SITE_URL]
GOTRUE_URI_ALLOW_LIST=https://ttprep.si/**                # [ADDITIONAL_REDIRECT_URLS] covers /auth/callback; nothing else
GOTRUE_EXTERNAL_EMAIL_ENABLED=true                        # [ENABLE_EMAIL_SIGNUP]
GOTRUE_MAILER_AUTOCONFIRM=false                           # [ENABLE_EMAIL_AUTOCONFIRM] only after real SMTP works
GOTRUE_SMTP_HOST=<same as SMTP_HOST>                      # [SMTP_HOST]
GOTRUE_SMTP_PORT=587                                      # [SMTP_PORT]
GOTRUE_SMTP_USER=<same as SMTP_USER>                      # [SMTP_USER]
GOTRUE_SMTP_PASS=<same as SMTP_PASS>                      # [SMTP_PASS]
GOTRUE_SMTP_ADMIN_EMAIL=noreply@ttprep.si                 # [SMTP_ADMIN_EMAIL] the From address
GOTRUE_SMTP_SENDER_NAME=TopTierPrep AI                    # [SMTP_SENDER_NAME]
GOTRUE_MAILER_URLPATHS_CONFIRMATION=/auth/v1/verify       # [MAILER_URLPATHS_*] keep the stock values
GOTRUE_MAILER_URLPATHS_RECOVERY=/auth/v1/verify
GOTRUE_MAILER_URLPATHS_INVITE=/auth/v1/verify
GOTRUE_MAILER_URLPATHS_EMAIL_CHANGE=/auth/v1/verify
GOTRUE_MAILER_TEMPLATES_CONFIRMATION=https://ttprep.si/email/confirmation.html
GOTRUE_MAILER_TEMPLATES_RECOVERY=https://ttprep.si/email/recovery.html
GOTRUE_MAILER_TEMPLATES_MAGIC_LINK=https://ttprep.si/email/magic_link.html
GOTRUE_MAILER_TEMPLATES_EMAIL_CHANGE=https://ttprep.si/email/email_change.html
GOTRUE_MAILER_TEMPLATES_INVITE=https://ttprep.si/email/invite.html
GOTRUE_MAILER_TEMPLATES_REAUTHENTICATION=https://ttprep.si/email/reauthentication.html
GOTRUE_MAILER_SUBJECTS_CONFIRMATION=Confirm your email for TopTierPrep AI
GOTRUE_MAILER_SUBJECTS_RECOVERY=Reset your TopTierPrep AI password
GOTRUE_MAILER_SUBJECTS_MAGIC_LINK=Your TopTierPrep AI sign-in link
GOTRUE_MAILER_SUBJECTS_EMAIL_CHANGE=Confirm your email for TopTierPrep AI
GOTRUE_MAILER_SUBJECTS_INVITE=You are invited to TopTierPrep AI
GOTRUE_MAILER_SUBJECTS_REAUTHENTICATION=Your TopTierPrep AI confirmation code
```

The stock Supabase compose file passes only some of these into the `auth` container: add the
`GOTRUE_MAILER_TEMPLATES_*` and `GOTRUE_MAILER_SUBJECTS_*` lines to its `environment:` block. GoTrue fetches the
template files over HTTP and falls back to its plain default if a file cannot be loaded, so check that
`curl -I https://ttprep.si/email/confirmation.html` works from the server. After changing email text, run
`npx tsx scripts/email/build-auth-templates.ts` and deploy the app.

What the templates link to:

- `recovery.html` links to `{{ .SiteURL }}/reset-password/confirm?token_hash={{ .TokenHash }}&type=recovery`, our own
  page, so a reset asked for on a laptop also works when the email is opened on a phone. `GOTRUE_SITE_URL` must be
  the app's address for that link to be right.
- `confirmation.html`, `email_change.html`, `magic_link.html` and `invite.html` use `{{ .ConfirmationURL }}`
  (GoTrue's `/verify`, then back to the `redirect_to` the app sent). `email_change.html` is also the first email of a
  demo account that signs up: it says "confirm your email" when GoTrue has no old address.
- The app's own reminder emails hold their 600 px width in Outlook for Windows; the GoTrue templates cannot (Go's
  `html/template` removes the conditional comments that need), so in that one app they fill the reading pane.

GoTrue keeps an audit log with the email of every sign-in. "Delete my account" removes the deleted user's rows
(`forget_deleted_auth_users()` above). If your GoTrue version supports it, `GOTRUE_AUDIT_LOG_DISABLE_POSTGRES=true`
stops writing those rows to the database at all.

## Admin panel

`/admin` shows every user (with full emails), their countries, growth and usage. It was asked for by the owner for
the jury (20 Dec 2026) and is not in the spec. For everyone who is not an admin it is a plain 404, and there is no
link to it in the main menu: admins get an "Admin" button at the top right.

Sign-up confirms emails without a link on this server, so an email address alone proves nothing. Add to
`/opt/toptierprep/app.env`, then `up -d` again:

```sh
ADMIN_USER_IDS=<uuid>,<uuid>        # auth.users.id, comma-separated; works with any sign-in method
ADMIN_GOOGLE_EMAILS=owner@gmail.com # comma-separated; only counts when that account signs in with Google
```

Both empty or missing = nobody is admin. An email in `ADMIN_GOOGLE_EMAILS` opens the panel only when the account has a
Google sign-in for that same address and was not first made with a password (someone could have signed up with that
address before the owner). For such an account use its ID: `select id from auth.users where email = '...';`.

"Last active" in the users table is the latest of the last sign-in, the last page view or action in the last 30 days,
and the last plan save. For the plan save, apply `0011_profiles_touch.sql` once, the same way as 0009 (auto-deploy
does not run migrations). It makes `profiles.updated_at` follow every save; before it, that time is the first save.

```sh
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/migrations/0011_profiles_touch.sql
```

Local review without signing in: never put `ADMIN_DEV_PREVIEW` in `.env.local`. That file points at the production
database, and `npm run dev` listens on the whole network, so anyone on the same Wi-Fi could open the panel. Set it
for one dev server that listens on this computer only, then open `http://127.0.0.1:3300/admin`:

```sh
ADMIN_DEV_PREVIEW=on npx next dev -H 127.0.0.1 -p 3300
```

The panel also checks that the request is addressed to `localhost`, `127.0.0.1` or `[::1]`, and gives a 404 to
anything else. A production build ignores the flag.
