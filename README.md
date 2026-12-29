# LifeLog — Private Self-Hosted Personal Journal & Milestone Tracker

<p align="center">
  <img src="./public/icons/192.png" alt="LifeLog Logo" width="120" height="120">
</p>

[![LifeLog CI](https://github.com/mskian/lifelog/actions/workflows/ci.yml/badge.svg)](https://github.com/mskian/lifelog/actions/workflows/ci.yml)

**LifeLog** is a fast, private, self-hosted personal journal for daily notes, personal release notes, achievements, and life milestones. Keep your writing encrypted on your own server, visualize your year with a GitHub-style activity dot graph, review yearly recaps, and optionally share selected entries with clean public links.

[Overview](#what-is-lifelog) · [Features](#key-features) · [Server Setup (Docker)](#server-setup-with-docker) · [Local Setup](#local-computer-setup) · [How to Use](#how-to-use-lifelog) · [CLI Commands](#full-cli-commands) · [Docker Commands](#full-docker-commands) · [Settings](#settings-guide) · [Backup & Restore](#backup-and-restore) · [Troubleshooting](#troubleshooting) · [Privacy](PRIVACY.md) · [Security](SECURITY.md)

---

## What is LifeLog?

LifeLog is your own private notebook on the web. Unlike cloud note apps that store your thoughts on someone else’s platform, LifeLog runs on a server or computer that **you** control.

It is designed for one person (one owner account), keeps every note locked (encrypted) before saving it to disk, and gives you a calm, distraction-free place to record what matters—from quick daily reflections to personal launches, wins, and major milestones.

---

## Key Features

- **Four Clear Categories:** Organize entries as **Notes**, **Release notes**, **Achievements**, or **Milestones**.
- **Rich Markdown Writing (up to 5,000 characters):** Write formatted notes with headings, bold, italic, strikethrough (`~~text~~`), highlights (`==text==`), bullet lists, numbered lists, checklists (`- [ ]` / `- [x]`), quotes, inline code, and code blocks—plus a handy formatting bar and live preview.
- **Comfortable Reading Mode:** Entries longer than 200 characters automatically show a clean preview with a **Read more** button that opens a dedicated, distraction-free reading page for both private and public notes.
- **Yearly Activity Dot Graph:** See your entire year at a glance with an interactive GitHub-style dot grid. Click any active dot to jump straight to that day’s entries.
- **Yearly Recap:** Review total entries, active days, active months, monthly bar charts, category totals, and your most active day of the year.
- **Private by Default, Share When You Want:** Every entry starts private. Flip any entry to **Public** to get a clean, readable share link—and turn it back to **Private** anytime to revoke access.
- **Light, Dark, and System Themes:** Comfortable readability day or night on phones, tablets, and desktops.
- **Installable Web App:** Add LifeLog to your phone home screen or desktop for an app-like experience, with a clean offline screen when your internet drops.
- **No Tracking, No Ads:** Zero analytics, zero cookies for advertising, and all fonts and icons are bundled locally.

---

## Server Setup with Docker

Hosting LifeLog on a small Linux server (VPS) lets you access your journal from your phone and computer using your own HTTPS web address.

### What you need

- A Linux server with **Docker** and **Docker Compose** installed
- A domain name (for example, `journal.example.com`)
- `curl`, `unzip`, and a text editor like `nano`

### Step 1: Check your server

```sh
sudo docker version
sudo docker compose version
sudo ss -ltn 'sport = :4827'
```

Make sure Docker and Docker Compose both print version numbers. Port `4827` should be free (if something else uses it, pick another port in `.env`).

### Step 2: Unpack the files

Run these commands from the folder where you downloaded `LifeLog-v1.0.0.zip`:

```sh
sudo mkdir -p /var/www/lifelog
sudo chown -R 1000:1000 /var/www/lifelog
cd /var/www/lifelog
sudo install -d -m 700 -o 1000 -g 1000 data
```

> Keep the `data` folder safe—this is where your journal database lives across updates.

### Step 3: Create your private settings file (`.env`)

Generate your unique secret keys automatically using Docker:

```sh
sudo docker run --rm --user "$(id -u):$(id -g)" -v "$PWD:/work" -w /work node:24-alpine node cli/setup.mjs
nano .env
sudo chmod 600 /var/www/lifelog/.env
```

Update only `ORIGIN` (your exact HTTPS website address, without a trailing slash) and `PROXY_MODE`:

```dotenv
ORIGIN=https://journal.example.com
PROXY_MODE=caddy
```

Save the file (`Ctrl+O`, `Enter`, `Ctrl+X`).

> **Important:** Copy the three secret keys in `.env` (`ENTRY_KEY`, `BETTER_AUTH_SECRET`, and `SETUP_KEY`) into a trusted password manager. If you lose `ENTRY_KEY`, your encrypted notes cannot be unlocked.

### Step 4: Start LifeLog

```sh
sudo docker compose config --quiet
sudo docker compose up -d --build --wait
sudo docker compose ps
curl -fsSI http://127.0.0.1:4827/api/reachable
```

You should see `HTTP/1.1 204` and `X-LifeLog-Ready: 1`. LifeLog listens only on `127.0.0.1:4827` (private to your server).

### Step 5: Connect your HTTPS web address

Put one reverse proxy in front of LifeLog so your connection is encrypted with HTTPS:

| Proxy | `PROXY_MODE` value | Sample config file | How it works |
| --- | --- | --- | --- |
| **Caddy** (easiest) | `caddy` | `deploy/Caddyfile` | Automatically gets and renews free HTTPS certificates. |
| **Nginx** | `nginx` | `deploy/nginx.conf` | Paste the location block into your existing HTTPS server block and run `sudo nginx -t`. |
| **Cloudflare Tunnel** | `cloudflare` | `deploy/cloudflared.yml` | Connects your server to Cloudflare without opening server ports. |

Example for Caddy:

```sh
sudo nano /etc/caddy/Caddyfile
sudo caddy validate --config /etc/caddy/Caddyfile && sudo systemctl reload caddy
curl -fsSI https://journal.example.com/api/reachable
```

Whenever you edit `.env`, recreate the container so changes take effect:

```sh
sudo docker compose up -d --force-recreate --wait
```

#### Step 6: Clean up command after setup

```sh
docker builder prune -f
```

---

## Local Computer Setup

Want to try LifeLog on your own Mac or Linux computer first? Make sure **Node.js 24** (`>=24.12.0 <25`) is installed, then run:

```sh
npm install --global pnpm@latest
pnpm install --frozen-lockfile
node cli/setup.mjs
pnpm dev
```

Leave `ORIGIN` empty and `PROXY_MODE=direct` in `.env` for local testing. Open `http://127.0.0.1:5173` in your browser. Press `Ctrl+C` in the terminal to stop.

---

## How to Use LifeLog

### 1. Create your owner account (one time only)

1. Open your LifeLog web address.
2. Enter your **Name**, paste the **`SETUP_KEY`** from your `.env` file, enter your **Email**, and choose a strong **Password** (12 to 100 characters).
3. Click **Create owner account**. Once created, new sign-ups are permanently closed.
4. For extra safety, open `.env`, delete the `SETUP_KEY=...` line, and restart LifeLog (`sudo docker compose up -d --force-recreate --wait` or restart `pnpm dev`). Keep `ENTRY_KEY` and `BETTER_AUTH_SECRET`.

### 2. Everyday Usage

- **Write an entry:** Click **New entry** (or **Write** on mobile). Add a title (up to 120 characters), pick a category (**Note**, **Release**, **Achievement**, or **Milestone**), set the date/time, and write up to **5,000 characters** of Markdown. Use the toolbar buttons for headings, bold, italic, highlights, checklists, quotes, or code, then click **Preview** to see how it looks before clicking **Save entry**.
- **Read long entries comfortably:** Entries over 200 characters show a clean summary with a **Read more** button. Click **Read more** (or any entry title) to open the full entry on its own reading page.
- **Share an entry publicly:** In the editor, change **Visibility** from **Private** to **Public** and save. Click **Copy public link** on the entry card or reading page to share it. Switch it back to **Private** or delete it anytime to turn off public access.
- **Browse and filter:** Go to **Entries** to switch years, filter by category, or view a single day. Click **Clear filters** to return to the full year timeline.
- **Explore your year:** Open **Overview** to see your yearly highlights and click any colored dot in the **Life activity** graph. Open **Recap** to see monthly bars, category totals, and your busiest day.
- **Change appearance or install:** Pick **System**, **Light**, or **Dark** theme anytime. Click **Install app** (or use your browser’s *Add to Home Screen* option) to use LifeLog like a native app.
- **Auto-lock reminder:** For your privacy, LifeLog locks automatically after **30 minutes** without activity. Save your writing before stepping away.

---

## Full CLI Commands

LifeLog includes a built-in command-line tool for setup, checking journal stats, and resetting your password if you ever forget it.

### Using Docker (recommended on a server)

| Command | What it does |
| --- | --- |
| `sudo docker run --rm --user "$(id -u):$(id -g)" -v "$PWD:/work" -w /work node:24-alpine node cli/setup.mjs` | Generates a brand-new `.env` file with fresh secret keys (refuses to overwrite an existing `.env`). |
| `sudo docker compose exec lifelog node cli/index.mjs status` | Shows whether an owner account is registered, total entries, and how many are public. |
| `sudo docker compose exec lifelog node cli/index.mjs reset-password` | Privately prompts you for a new password (12–100 characters) and signs out all devices. |

### Using Node / pnpm directly (local or native install)

| Command | What it does |
| --- | --- |
| `node cli/setup.mjs` | Creates `.env` with secure random keys once. |
| `pnpm run cli status` | Displays owner registration status, total entries, and public entry count. |
| `pnpm run cli reset-password` | Resets the owner password interactively and logs out all active sessions. |
| `pnpm dev` | Starts both the local server and Vite frontend for development. |
| `pnpm run check` | Runs TypeScript checks across the project. |
| `pnpm run build` | Checks types and builds the production frontend into `dist/`. |
| `NODE_ENV=production pnpm start` | Runs the production server directly (requires HTTPS `ORIGIN` in `.env`). |
| `pnpm test` | Runs the automated test suite on temporary data. |
| `pnpm run benchmark` | Runs an optional performance benchmark on temporary data. |

---

## Full Docker Commands

Run all Docker Compose commands from `/var/www/lifelog`:

| Task | Command |
| --- | --- |
| Validate `compose.yaml` | `sudo docker compose config --quiet` |
| Build and start in background | `sudo docker compose up -d --build --wait` |
| Check container health & status | `sudo docker compose ps` |
| Verify app responds locally | `curl -fsSI http://127.0.0.1:4827/api/reachable` |
| View recent logs (last 30 lines) | `sudo docker compose logs --tail=30 lifelog` |
| Follow live logs | `sudo docker compose logs -f lifelog` |
| Stop LifeLog (keeps your data) | `sudo docker compose stop` |
| Start stopped container | `sudo docker compose start` |
| Restart container | `sudo docker compose restart` |
| Apply changes after editing `.env` | `sudo docker compose up -d --force-recreate --wait` |
| Rebuild after code updates | `sudo docker compose up -d --build --wait` |
| Stop and remove container (keeps `data/`) | `sudo docker compose down --remove-orphans` |
| Check journal status inside container | `sudo docker compose exec lifelog node cli/index.mjs status` |
| Reset password inside container | `sudo docker compose exec lifelog node cli/index.mjs reset-password` |

---

## Settings Guide

All settings live in your `.env` file:

| Setting | Plain-language meaning |
| --- | --- |
| `ORIGIN` | Your exact website address (like `https://journal.example.com`). Leave blank only when testing locally with `pnpm dev`. |
| `PORT` | Internal port LifeLog listens on (default `4827`). Keep this private on your server. |
| `PROXY_MODE` | Tell LifeLog which web proxy sits in front of it: `direct`, `caddy`, `nginx`, or `cloudflare`. |
| `TZ` | Time zone used for dates and times (default `Asia/Kolkata`, shown in 12-hour format). |
| `BETTER_AUTH_SECRET` | Secret key that protects your sign-in sessions. Never share or change it. |
| `SETUP_KEY` | One-time secret code needed to create your owner account. **Delete this line from `.env` after setup.** |
| `ENTRY_KEY` | Master key that locks and unlocks your entry titles and notes. **Back this up safely—losing it means losing access to your entries.** |
| `DATA_DIR` | Folder where the database is stored (`data` locally, `/data` inside Docker). |

---

## Backup and Restore

### Creating a backup

Pause LifeLog briefly so the database file is copied cleanly:

```sh
cd /var/www/lifelog
umask 077
backup="$HOME/lifelog-$(date +%Y%m%d-%H%M%S).tar.gz"
sudo docker compose stop
sudo tar -czf - data > "$backup" && tar -tzf "$backup" >/dev/null
sudo docker compose start
```

Store your backup file somewhere safe, and keep your `.env` file in a separate password manager. You need **both** the backup and your original `ENTRY_KEY` to restore your notes.

### Restoring a backup

On a clean LifeLog folder (with no `data` folder yet), put your original `.env` back in place, set `backup` to your archive path, and run:

```sh
chmod 600 .env
sudo tar -xzf "$backup" -C /var/www/lifelog
sudo chown -R 1000:1000 data
sudo chmod 700 data
sudo docker compose up -d --build --wait
sudo docker compose exec lifelog node cli/index.mjs status
```

After restoring, reset your password with the CLI command to clear any old sign-in sessions, and double-check which entries are set to Public.

---

## Troubleshooting

| Problem | Easy fix |
| --- | --- |
| Setup says `.env` already exists | That is a safety feature so your keys are never accidentally overwritten. Edit `.env` directly instead. |
| Container shows unhealthy | Check that port `4827` is free, `ORIGIN` starts with `https://`, `data/` is owned by `1000:1000`, and `ENTRY_KEY` matches your database. |
| Website shows `502 Bad Gateway` | Confirm LifeLog is running (`sudo docker compose ps`) and your proxy forwards to `http://127.0.0.1:4827`. |
| Login fails with session/forbidden error | Make sure `ORIGIN` in `.env` matches the exact URL in your browser address bar, cookies are enabled, and refresh the page. |
| "Too many attempts" message | Wait for the countdown shown in the message. If using a proxy, verify `PROXY_MODE` matches your setup. |
| Install app button is missing | Installing requires HTTPS (or localhost) and a browser that supports web app installation. If already installed, the button hides automatically. |

---

## License

LifeLog is open-source software released under the [MIT License](LICENSE). Bundled fonts and icons retain their respective open licenses in `licenses/`.
