# KKM Games frontend (static site, deploy on Vercel)
No build step. Edit js/config.js -> set KKM_API_URL to your Render backend address (no trailing slash), then deploy this folder on Vercel (Framework Preset: Other).

Online multiplayer (Tic Tac Toe, Rock Paper Scissors, Memory Match, Sliding Puzzle; Ninja Ramen Rush is single-player):
- js/mp.js        connection, online list, challenges, friend links and the match frame (players, status, buttons)
- js/mp-games.js  the board for each online game (one small function per game)
Friend links look like  https://YOUR-SITE.vercel.app/#/join/ABC123

Local: VS Code Live Server (port 5500), with the backend running on http://localhost:5000. On localhost the site finds the backend by itself.


## v3 changes
- New game: **Hokage Ascent** (a 2048 where every tile is an anime character from assets/img: Tobi 2 ... Itachi 256, Pain 512, Kurama 1024, Naruto/Hokage 2048). Single player: 4 target levels with undos + a **Time Attack** level (3:00 countdown, highest score counts), and an online race.
  Files: js/hokage.js (board + single player), js/engine2048.js (rules, shared with the server), the online screen is at the bottom of js/mp-games.js,
  card art assets/thumb/hokage-ascent.jpg. Daily challenge "Rise to Hokage" added.
- New background (assets/ui/game-bg.jpg desktop, game-bg-m.jpg portrait crop for phones) with a slow drift, plus small floating lanterns
  (js/ambient.js, sprites in assets/lanterns/). Lanterns are off inside the dojo (indoor room): delete `body.dojo .lanterns{display:none}` in css/style.css to show them there.
- Responsive pass: the sign / INSTRUCTIONS panel is a bottom sheet on tablets and phones, Ninja Ramen Rush fits any screen (board size is computed in js/pacman.js),
  landscape-phone layouts, big-monitor layouts, multiplayer screens on phones. All new rules are at the end of css/style.css ("v4 RESPONSIVE LAYER").
- js/engine2048.js is an identical copy of the backend's realtime/games/engine2048.js. If you change one, change both.

## v3.1 (2048 update)
- Tiles use the anime character images (map in js/hokage.js: `HK_CHAR`). Change the characters there.
- Timer: Time Attack level (LEVELS.hok `timed:180`), a countdown bar that turns red in the last 20s, and the online race is now a pure 3 minute score race:
  the HIGHER SCORE when the timer ends wins (no tile ends the match early). The duration is `LIMIT_MS` in the backend's realtime/games/hokage.js.

## PWA (installable app)
- `manifest.webmanifest`, `sw.js` (offline shell + caching), `offline.html`, `js/pwa.js` (registers the worker, "Install app" button), `browserconfig.xml`, `favicon.ico`.
- Icons are in `icons/`: icon-192/256/354/512 (transparent, purpose "any"), maskable-192/512 (black background), favicons, apple-touch-icon, logo-96 (header logo).
- Must be served over HTTPS (Vercel does this) or localhost. Opening index.html straight from disk (file://) will not install.
- After changing files, bump `VERSION` in `sw.js` so the precache refreshes.

## Notifications, friends and SEO
- Header bell opens **Friends & alerts**: add friends by player ID, turn push notifications on, choose what to be notified about.
- Backend needs VAPID keys for push (see backend README). Without them everything else still works.
- SEO: after deploying run `node set-domain.js https://your-real-address` once. Then submit `https://your-address/sitemap.xml` in Google Search Console.
- Landing pages for each game are in `play/`. Each links into the app.

## Admin + event modes (v12)
- Log in as the admin (ID `kkm0001`, password `kkm0001v` unless you changed ADMIN_PASSWORD on the backend). A shield button appears in the header -> `#/admin`.
- The Admin Control Room starts / stops the **Halloween** and **Christmas** events for every player at once, previews each mode's music, resets event quests,
  and has a Cheats ON/OFF switch for the cheat panel in online matches (backtick key shows/hides it during a match).
- `js/events.js`: event state, theme (body.ev-halloween / body.ev-christmas in css/style.css), floating effects, header pill, admin page.
- `js/sfx.js`: three generated background tunes (Normal, Halloween, Christmas; crossfade on switch) and themed sound effects. No audio files.
- `js/app.js`: EVENT_QUESTS (5 quests + a bonus per event, shown on the Challenges page while the event is on).
- Backgrounds: assets/ui/halloween-bg(.jpg|-m.jpg), christmas-bg(.jpg|-m.jpg). Service worker cache is now `kkm-v4`.
