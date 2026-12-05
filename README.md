# Hasnu's Habits

A calm little habit, sleep and focus tracker that installs on an iPhone Home Screen as a web app (PWA).
No App Store, no server, no build step: everything is stored on the phone (IndexedDB).

## Features
- **Today**: greeting, daily quote, tap-to-complete habits with streaks, last night's sleep
- **Habits**: custom habits (icon, color, weekdays), month calendar per habit, tap past days to backfill
- **Sleep**: bedtime, wake time and quality log, 7-night chart, average, bedtime consistency
- **Focus**: Pomodoro timer (25/5/15, adjustable) that keeps time correctly in the background
- **Insights**: weekly summary, what went well, and areas to improve
- **Quotes**: built-in library with favourites, plus your own quotes (shown more often)
- **Reminders**: in-app nudges at set times, a Home Screen badge with the count of pending habits, and local notifications
- Light and dark theme, offline support, and JSON backup export/import

## Run locally
    python3 -m http.server 8080      # or: npx serve .
Open http://localhost:8080. Add `?seed=1` to load demo data into an empty app.

## Put it on her iPhone
iOS needs HTTPS for Home Screen apps, so host this folder on any free static host. Only the code is uploaded; her data never leaves the phone.
- **GitHub Pages**: push this folder to a repo, then Settings → Pages → deploy from the `main` branch root.
- **Cloudflare Pages / Netlify**: drag and drop this folder.

Then, on the iPhone: open the URL in **Safari** → **Share** → **Add to Home Screen** → open the app from the Home Screen → Settings → **Enable reminders**.

## Updating
After changing files, bump `VERSION` in `sw.js` (for example `hh-v2`) so installed copies fetch the new files. The update appears the second time the app is opened.

## About notifications
With no server, iOS can only show notifications while the app is open or still running in the background. Scheduled push reminders while the app is fully closed would need a small Web Push server (VAPID plus a cron job). `js/notify.js` is the single place to add one.

## Icons
`node scripts/make-icons.mjs` regenerates `icons/` (no dependencies).
