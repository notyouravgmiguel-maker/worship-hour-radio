# Deploying to cPanel with Git™ Version Control

No FTP passwords or GitHub secrets needed.

1. Every push to `main` that changes `web/`, `.cpanel.yml`, or `.github/workflows/deploy.yml` builds the React app in GitHub Actions and publishes `dist/` + `.cpanel.yml` to the **`deploy`** branch.
2. **cPanel → Git™ Version Control** clones that `deploy` branch and runs [`.cpanel.yml`](../.cpanel.yml) to copy the built files into `$HOME/public_html/`. It replaces the host's own `index.html`.

## One-time cPanel setup

1. Open **cPanel → Git™ Version Control → Create**.
2. Toggle **Clone a Repository** on and enter:
   - **Clone URL:** `https://github.com/notyouravgmiguel-maker/worship-hour-radio.git`
   - **Repository Path:** `repositories/worship-hour-radio` (outside `public_html/`)
   - **Repository Name:** `worship-hour-radio`
3. Click **Create**.
4. Open **Manage** on the new repository:
   - Switch **Checked-Out Branch** to **`deploy`** and click **Update**.
   - Open the **Pull or Deploy** tab:
     - Click **Update from Remote** to pull the latest build.
     - Click **Deploy HEAD Commit** to run `.cpanel.yml` and copy files into `$HOME/public_html/`.
5. Open `https://worshiphour.com.ng/`.

## Moving to another address

- Change `SITE_URL` in `web/.env.production` to the new address, with a `/` at the end. Links, images and WhatsApp previews all use it.
- Change `DEPLOYPATH` in `.cpanel.yml` to match: `$HOME/public_html/` for the main address, `$HOME/public_html/folder/` for a folder.
- Push to `main`, wait for the GitHub Action to finish, then in cPanel click **Update from Remote** → **Deploy HEAD Commit**.

## Setting up the database (once)

Until this is done the site shows its built-in samples, so nothing breaks.

1. **cPanel → MySQL® Databases:** create a database, create a user with a strong password, and add the user to the database with **All Privileges**. cPanel puts your account name in front of both names.
2. **cPanel → phpMyAdmin:** click the new database on the left, open **Import**, and import [`database/schema.sql`](../database/schema.sql), then [`database/seed.sql`](../database/seed.sql).

   Did you import these before 22 December 2026? Then import only [`database/update-2026-12-22.sql`](../database/update-2026-12-22.sql), once. Before 23 December 2026? Then also [`database/update-2026-12-23.sql`](../database/update-2026-12-23.sql). Before 24 December 2026? Then also [`database/update-2026-12-24.sql`](../database/update-2026-12-24.sql).
3. **cPanel → File Manager:** in your home folder, next to `public_html` and **not inside it**, create `worship-hour.env`:

   ```ini
   host = "localhost"
   name = "account_database"
   user = "account_user"
   password = "the password"
   setup_code = "at least 16 letters and numbers you make up"
   ```

   Never put this file or the password in the GitHub repository: it is public. If the password contains a `"`, choose another one.
4. Open `https://worshiphour.com.ng/api/content.php`. It should show programmes and episodes. If it says the content is not available, check the first four lines in the file; the reason is in cPanel's error log.
5. Open `https://worshiphour.com.ng/admin/`, press **First time here, or forgot your password?**, and fill in the setup code, your email and a password you make up. That is your admin account.

`setup_code` is what lets you make your admin account, and set a new password if you forget it. Empty it (`setup_code = ""`) after you have signed in.

Add other admins under **Team** in the admin. Each gets a link to choose their own password. It works once, for seven days.

## Uploads

There is nothing to set up. Recordings and pictures go to `public_html/media/` on your own hosting, in small parts, so the host's upload limit does not matter. An hour of sound is about 45 to 60 MB. Watch **Disk Usage** in cPanel, and download the `media` folder now and then: the weekly database backup does not hold it.

If you move the site to another folder, move `media` along.

### A safe copy in Backblaze B2 (free up to 10 GB, no card)

Every upload is then copied to Backblaze, and so is the weekly database backup. Listeners still play from your hosting.

1. Make a bucket and keep it **Private**: the database backup has people's names and email addresses in it.
2. Under **Application Keys**, add a key for only that bucket, with **Read and Write**. The secret `applicationKey` is shown once. Never put it in a chat, an email or GitHub.
3. Add these lines to `worship-hour.env`. The **Endpoint** is on the bucket's own card, under **Buckets**:

   ```ini
   r2_host = "the Endpoint, such as s3.eu-central-003.backblazeb2.com"
   r2_key = "keyID"
   r2_secret = "applicationKey"
   r2_bucket = "your bucket"
   r2_backup_bucket = "your bucket"
   ```
4. Test it on the hosting (WAMP cannot reach Backblaze safely without extra setup): run the backup once (see **Weekly backup**). It says **Copied to the storage**, or what went wrong.

### Later, if the hosting gets full

Files can also be played from the storage: make a second, public bucket for `r2_bucket`, and add its address as `r2_public`, such as `https://s3.eu-central-003.backblazeb2.com/your-public-bucket`. Files uploaded from then on do not stay on the hosting. Keep the private bucket for `r2_backup_bucket`: the backup refuses to go to a public one.

Backblaze gives free downloads up to three times what you store: with 1 GB of episodes, about 60 full plays of 50 MB a month. After that it costs $0.01 per GB. Cloudflare R2 has no such limit but asks for a card: use `r2_account = "your account ID"` in place of `r2_host`.

To open a recording that is in the storage in the sound editor, its bucket must allow your site to read it (**CORS Rules** in the bucket's settings).

## Setting up email

The site writes to people who join the waitlist ("please confirm", then new episodes and events), to people who answer about an event, and to the team when something arrives. PHPMailer is built in and sends it all, through Gmail, your own mailbox or Resend. One is enough. With more, you choose on the **Email settings** page which one goes first for quick emails (confirmations, event answers, the team) and which one for news to the whole waitlist. The others help when the first cannot send. Quick emails always go before news.

1. **Resend** (needs your own domain): make an account at resend.com, add your domain under **Domains**, and copy the DNS records it shows into **cPanel → Zone Editor**. When the domain says *Verified*, create an **API key** with *Sending access* only.
2. **Gmail:** use an account made for the station, not a personal one: people see its address. Turn on **2-Step Verification**, then create an **app password** at myaccount.google.com/apppasswords. A normal password does not work. Gmail stops at roughly 500 emails a day.
3. **Your own mailbox** (such as hello@worshiphour.com.ng): make it in **cPanel → Email Accounts**, then press **Connect Devices** there for the outgoing server and port.
4. In the admin, open **Email settings**, fill in the ones you use, press **Save**, then **Send me a test**. It says what went wrong if it did not work.

   If Resend cannot connect, your host may block port 465. Add `resend_port = "2465"` to `worship-hour.env`. If Gmail cannot connect, ask the host to allow outgoing mail to smtp.gmail.com.
5. In **cPanel → Cron Jobs**, add this every minute (or every five, if your host does not allow it). Nothing is sent without it. The admin's **Email settings** page shows the exact line for your account, and whether it is running:

   ```
   /usr/local/bin/php /home/account/public_html/api/send-mail.php
   ```

- **Writing to anyone:** in the admin, open **Write an email**. It goes to the addresses you type (50 at a time, they do not see each other) or, as a newsletter, to everyone on your list. A button at the end can lead to the episodes, the events or the page to join. The list below it says what was sent, what waits, and why something did not arrive.
- **Who is the team?** Every admin account, and the addresses you add on the **Email settings** page.
- **Pictures and social links:** each news email shows a picture that leads to the page: the episode's cover, or the station's. The social links from **Our station** and **Podcast** are at the bottom. The pictures only show once the site is on the internet.
- **A new episode is announced within a minute or so of coming out**, and that cannot be undone. To publish without an email, set `announced` to 1 in the `episodes` table first. The samples are never announced.
- **An event is only announced** when "People can sign up" is on. Its form has a switch to leave the email out.
- **The day before an event**, from nine in the morning, everyone who said they are coming gets a reminder, once. Switch it off under **Show or hide**.
- The keys are kept in `worship-hour-forms/email.json` in your home folder, outside the website. The admin never shows them again. `mail_from`, `resend_key`, `gmail_user` and `gmail_password` in `worship-hour.env` still work; what is saved in the admin wins.
- Emails that did not go out are tried again for about five days. The reason is in the `emails` table, under `error`.
- Resend does not tell the site when an address bounces. Look at its dashboard now and then, and delete those addresses from `subscribers`.
- Never put these keys in the GitHub repository. If one gets out, delete it at Resend or Google and make a new one.

## Notifications on phones and computers

There is nothing to set up. They need `https://` and the same cron job as email, but no email account.

- **Listeners** turn them on under **More**, or next to the waitlist form. They hear about new episodes and events, and the day before an event.
- **The team** turns them on in the admin, under the bell, on each device. They hear when someone writes or answers about an event.
- **On an iPhone** they only work after adding the site to the home screen.
- Our key is made by itself in `worship-hour-forms/push-key.pem`. Keep that file when you move to another host: without it everyone must turn notifications on again.

## Weekly backup

In **cPanel → Cron Jobs**, add this once a week (use your account name):

```
/usr/local/bin/php /home/account/public_html/api/backup.php
```

It keeps the newest 8 backups in `worship-hour-backups/` in your home folder, and copies each one to Backblaze or R2 when that is set up. cPanel emails you what it says. To put one back, import the `.sql.gz` file in phpMyAdmin: it replaces everything that is there now.

## The waitlist and the newsletter

The website is open from the start. The waitlist is its own page beside it: `https://worshiphour.com.ng/waitlist/`, with its own picture and text in WhatsApp and Facebook. It needs the database.

- **Newsletter instead:** in the admin, **Waitlist and newsletter** → turn off **Show the waitlist**. The same form and page then ask people to get the newsletter. It is one list: whoever joined stays on it. With the newsletter off too, nobody new can join.
- **To invite people:** the same page has the link to copy, to send on WhatsApp or to send by email.
- **A database from before 25 December 2026** needs [`database/update-2026-12-25.sql`](../database/update-2026-12-25.sql), once.
- **To hide the website for a while:** **Show or hide** → **Close it**. Then visitors only see the waitlist, and new episodes are not announced. Whoever has signed in to the admin still sees everything. It is a curtain, not a lock.

## Podcast feed

The address is `https://worshiphour.com.ng/api/rss.php`. Before you give it to Spotify, Apple Podcasts and Amazon Music:

- Move to your final domain first. The directories remember the address.
- Fill in the public email. The podcast has a picture already (`web/public/podcast.jpg`); you can choose another on the same page.

The admin's **Podcast** page checks this for you, has the address to copy and the sign-up page of each app, and says why an episode is not in the feed. It also shows by itself when Spotify, Apple or Amazon reads the feed, and fills in the Apple link. Paste the links of the other apps there: that puts their buttons on the site.
- Have at least one real episode out. The samples never go into the feed.

## The database on your computer

With WAMP running and the project in `C:\wamp\www\worshiphr`, create a database called `worshiphr` in phpMyAdmin and import the same two files. `npm run dev` then reads from it through WAMP.

The admin is at `http://localhost:5173/admin/`. The first time, press **First time here, or forgot your password?** and use the `setup_code` from `C:\wamp\worship-hour.env` (make that file with one line, `setup_code = "at least 16 letters and numbers"`, when it is not there).

The forms work too: messages go into the `messages` table. To add `setup_code` or storage lines on your computer, put them in `C:\wamp\worship-hour.env`.

To check every script, run this in `web/` after `npm run build`. It makes its own database and removes it afterwards:

```powershell
C:\wamp\bin\php\php8.2.0\php.exe test/api.test.php
```

## Reading what people send

The three forms (testimony, prayer, The Journey) go into the `messages` table. Read and answer them in the admin, under **Messages**: `https://worshiphour.com.ng/admin/`.

- When the database is down or not set up yet, messages go into `testimony.csv`, `prayer.csv` or `journey.csv` in `worship-hour-forms/` instead, in your cPanel home folder. Look there once after setting up the database: older messages are not moved.
- The team gets an email when something arrives (see **Setting up email**), at most one every 15 minutes. It says that something came, not what it says. Without Resend or Gmail, the server itself writes to the addresses in `notify.txt`, which often lands in spam.
- People write private things here. Delete what you no longer need.

## Good to know

- Nothing in `public_html/` or `public_html/` is deleted by `.cpanel.yml` (`api/`, `.htaccess`, etc. stay untouched).
- If you see a **Deployment is not available** message in cPanel, confirm you switched the **Checked-Out Branch** to **`deploy`** (that branch has `.cpanel.yml` + `dist/`).
