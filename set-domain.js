// Run once after you know your real address:   node set-domain.js https://your-site.vercel.app
const fs = require('fs'), path = require('path');
const site = (process.argv[2] || '').replace(/\/+$/, '');
if (!/^https?:\/\/[^/]+$/.test(site)) { console.error('Usage: node set-domain.js https://your-site.vercel.app'); process.exit(1); }
const files = ['index.html', 'robots.txt', 'sitemap.xml', ...fs.readdirSync('play').map(f => path.join('play', f))];
let n = 0;
for (const f of files) { const t = fs.readFileSync(f, 'utf8'); if (t.includes('https://YOUR-SITE.vercel.app')) { fs.writeFileSync(f, t.split('https://YOUR-SITE.vercel.app').join(site)); n++; } }
console.log('Updated ' + n + ' files to ' + site);
