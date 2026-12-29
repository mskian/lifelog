# LifeLog Privacy Guide

LifeLog is a personal journal made for one person. When you run LifeLog on your own server or computer, **you own and control 100% of your data**.

---

## Our Simple Privacy Promise

- **No tracking or ads:** LifeLog does not include Google Analytics, tracking pixels, advertising scripts, or third-party telemetry.
- **No external fonts or CDNs:** All fonts and icons are included directly inside the app so your browser does not need to contact outside services just to display your journal.
- **Your server, your rules:** Your entries never go to the LifeLog authors or any external cloud service unless you choose to store your own backups somewhere.

---

## What Information Is Stored

### On your server (in the SQLite database)

- Your owner account details (display name, email address, and a securely scrambled password).
- Your active sign-in session so you stay logged in while writing.
- Your journal entries:
  - **Titles and note text** are locked (encrypted) before being saved.
  - **Dates, times, categories, and private/public settings** are stored so your calendar, filters, and yearly recap work quickly.

### Temporarily in memory

- Short-term visitor request counters (used only to block spam and password-guessing). These live only in memory and disappear when the server restarts.
- Note: Your hosting provider, reverse proxy, or Cloudflare (if you use one) may keep standard web traffic logs under their own privacy policies.

### In your browser

- **Sign-in cookies:** Used only to keep your session active and protect login forms.
- **Theme preference:** Your choice of Light, Dark, or System appearance is saved in your browser’s local storage.
- **Offline screen:** When installed or visited online, your browser caches only the small offline fallback page and app icon—never your private journal entries.
- Always click **Sign out** before leaving a shared computer.

---

## Private vs. Shared (Public) Entries

- Every new entry starts **Private** and can only be read when you are signed in.
- If you change an entry to **Public**, anyone who has its unique `/p/...` link can open and read it without signing in.
- LifeLog asks search engines not to index shared pages, but you should still only share things you are comfortable letting others see or copy.
- You can switch any shared entry back to **Private**—or delete it—at any time to stop the link from working. (Keep in mind that screenshots or copies someone already made cannot be undone.)

---

## Keeping and Deleting Your Data

- Your entries stay saved until you delete them.
- If you delete an entry and later restore an older server backup, that older entry (and its previous sharing setting) will come back from the backup. Always check shared entries after restoring a backup.
- To completely remove LifeLog and all its data:
  1. Stop the Docker container (`sudo docker compose down`).
  2. Delete the `data/` folder, your `.env` file, any backup archives, and clear site data in your browser.

