# LifeLog Security Guide (v1.0.0)

LifeLog is built to keep your personal journal private and safe without needing a complicated setup. This guide explains how your notes are protected and the simple habits that keep your installation secure.

---

## How Your Notes Are Protected

- **Locked before saving:** Every entry title and note body is locked (encrypted) on your server before it is written to the database file. If someone opens the raw database file without your secret `ENTRY_KEY`, your titles and writing look like unreadable random characters.
- **Tamper checks:** Each locked title and note is tied to its own entry details (date, time, category, and visibility). If anyone alters the stored record, LifeLog refuses to open it.
- **Strong password protection:** Your sign-in password is never saved in plain text—only a secure one-way hash is stored.
- **What stays readable in the database:** While titles and note text are encrypted, basic filing details—such as dates, times, categories, private/public flags, your display name, and your email—remain readable to anyone with direct admin access to the server and database. Using disk encryption and encrypted backups adds full protection.

---

## Simple Safety Rules Before Going Online

1. **Always use HTTPS:** Run LifeLog behind Caddy, Nginx, or Cloudflare Tunnel so everything between your phone/browser and your server travels over an encrypted connection.
2. **Keep port `4827` private:** LifeLog listens only on `127.0.0.1` (inside your server). Do not open port `4827` directly to the public internet.
3. **Remove `SETUP_KEY` after creating your account:** Once you sign up as the owner, delete the `SETUP_KEY` line from `.env` and recreate the container.
4. **Protect your `.env` file:** Never post screenshots of `.env`, never commit it to Git, and store a backup copy of your `ENTRY_KEY` in a password manager.
   - **Important:** If you lose `ENTRY_KEY`, no one—not even a password reset—can recover your encrypted notes.
5. **Limit server access:** Only people you completely trust should have SSH, Docker, or backup access to your server.

---

## Sign-In, Auto-Lock, and Abuse Protection

- **Single owner only:** Once your owner account is created, nobody else can register an account on your site.
- **Automatic screen lock:** If you leave LifeLog open without touching it for **30 minutes**, the browser hides your screen and locks your session. Sessions also expire automatically after **12 hours** at most.
  - Unsaved writing stays only in temporary browser memory, so save your entry before leaving.
- **Safe cookies:** In production (HTTPS), sign-in cookies are locked to your exact website address and hidden from scripts.
- **Built-in sign-in request checks:** Every login, registration, save, delete, and sign-out request is verified against tampering and cross-site tricks.
- **Automatic slowdown against guessing:** If someone repeatedly tries wrong passwords or floods your site with requests, LifeLog temporarily pauses them and returns a wait time:
  - Sign-in attempts: up to 6 tries per 5 minutes per visitor (and 24 across the whole site)
  - Saving or deleting entries: up to 45 actions per minute
  - Reading public shared links: up to 60 views per minute
  - General app requests: up to 180 requests per minute
- **Clean content handling:** Markdown notes are rendered safely without executing raw HTML or unsafe links (only `http:`, `https:`, and `mailto:` links are allowed).

---

## Password Recovery and Emergency Steps

- **Forgot your password?** There is no public "forgot password" email button (to prevent outsiders from hijacking accounts). Instead, sign in to your server terminal and run:
  ```sh
  sudo docker compose exec lifelog node cli/index.mjs reset-password
  ```
  This sets a new password and immediately signs out every browser and device.
- **Suspect your server was compromised?**
  1. Stop the container and disconnect your proxy.
  2. Rebuild on a clean server from a trusted copy of LifeLog.
  3. Keep your original `ENTRY_KEY` if you plan to restore your backup, change your password, and review which entries are marked Public.

---

## Reporting a Security Issue

If you find a security bug in LifeLog:

- Use the project’s private security reporting channel if available, or contact the maintainer privately before sharing details publicly.
- Describe the version, what happened, and how to reproduce it using fake sample data.
- **Never** send your real `.env` file, database, cookies, or personal journal entries.

