# Deploying to cPanel with Git™ Version Control

No FTP passwords or GitHub secrets needed.

1. Every push to `main` that changes `web/`, `.cpanel.yml`, or `.github/workflows/deploy.yml` builds the React app in GitHub Actions and publishes `dist/` + `.cpanel.yml` to the **`deploy`** branch.
2. **cPanel → Git™ Version Control** clones that `deploy` branch and runs [`.cpanel.yml`](../.cpanel.yml) to copy the built files into a **safe preview folder** (`$HOME/public_html/wrship/`), leaving your live `public_html/index.html` and PHP settings untouched.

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
     - Click **Deploy HEAD Commit** to run `.cpanel.yml` and copy files into `$HOME/public_html/wrship/`.
5. Preview your site at `https://yourdomain.com/wrship/` (or point a test subdomain's Document Root to `public_html/wrship`).

## Going live later

When you are ready to replace your main homepage:
- Back up your existing `public_html/index.html` first.
- Change `SITE_URL` in `web/.env.production` to the new address, with a `/` at the end. Links, images and WhatsApp previews all use it.
- Change `DEPLOYPATH` in `.cpanel.yml` from `$HOME/public_html/wrship/` to `$HOME/public_html/`.
- Push to `main`, wait for the GitHub Action to finish, then in cPanel click **Update from Remote** → **Deploy HEAD Commit**.

## Good to know

- Nothing in `public_html/wrship/` or `public_html/` is deleted by `.cpanel.yml` (`api/`, `.htaccess`, etc. stay untouched).
- If you see a **Deployment is not available** message in cPanel, confirm you switched the **Checked-Out Branch** to **`deploy`** (that branch has `.cpanel.yml` + `dist/`).
