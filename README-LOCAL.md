# Run KKM Games on your own PC (no Render, Vercel or Atlas needed)

You need 3 things running: MongoDB, the backend (port 5000) and the frontend (port 5500).

## One-time setup
1. Install Node.js 18+ (LTS) from https://nodejs.org  -> check with:  node -v
2. Install MongoDB Community Server from https://www.mongodb.com/try/download/community
   Windows: tick "Install MongoDB as a Service" in the installer, so it starts by itself.
   (Prefer the cloud? Skip this and put your Atlas string in backend/.env as MONGODB_URI.)
3. Backend: open a terminal in the kkm-games-backend folder and run:
       npm install

## Every time you want to play
Terminal 1 - backend:
       cd kkm-games-backend
       npm start
   You must see:   MongoDB connected: kkm_games
                   KKM Games API + realtime running on port 5000
   Check http://localhost:5000  in the browser -> {"ok":true,"service":"KKM Games API"}

Terminal 2 - frontend (pick one):
   A) VS Code: open kkm-games-frontend, right click index.html -> "Open with Live Server" (port 5500)
   B) Any terminal:  cd kkm-games-frontend   then   npx http-server -p 5500
   Open http://localhost:5500   (use localhost or 127.0.0.1, NOT a LAN IP)

Log in / Create account works only while both terminals are running.

## If it still says "Cannot reach the server"
- Backend terminal not running or it crashed: read its last red line.
- "MongoDB connection / ECONNREFUSED 127.0.0.1:27017": MongoDB is not running.
  Windows: Win+R -> services.msc -> "MongoDB Server" -> Start. Mac: brew services start mongodb-community. Linux: sudo systemctl start mongod
- "JWT_SECRET is missing": the backend/.env file is missing (it is included, do not rename it).
- Using Atlas: Network Access must allow your IP (or 0.0.0.0/0) and the password must be URL-encoded.
- Port 5000 busy (macOS AirPlay uses it): set PORT=5001 in backend/.env and
  in frontend/js/config.js set  window.KKM_API_URL = 'http://localhost:5001';
- Do not leave CLIENT_ORIGIN set to a vercel address in .env when testing locally.
