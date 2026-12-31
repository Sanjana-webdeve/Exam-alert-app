// Runs daily on GitHub. Reads the exam list from index.html, so edit dates there only.
import fs from 'fs';
const html = fs.readFileSync('index.html', 'utf8');
const list = name => Function('return ' + html.match(new RegExp('const ' + name + '=(\\[[\\s\\S]*?\\]);'))[1])();
const today = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
const shift = (iso, m, d) => {
  const [y, mo, day] = iso.split('-').map(Number);
  const last = new Date(Date.UTC(y, mo - m, 0)).getUTCDate();
  return new Date(Date.UTC(y, mo - 1 - m, Math.min(day, last) - d)).toISOString().slice(0, 10);
};
const due = [];
for (const [name, apply, exam] of list('E'))
  for (const [label, raw] of [['apply by', apply], ['exam on', exam]]) {
    if (!raw) continue;
    const date = raw.slice(0, 10);
    const hits = [[2, 0, '2 months left'], [1, 0, '1 month left'],
      ...[20, 15, 10, 5, 4, 3, 2, 1, 0].map(d => [0, d, d ? d + (d > 1 ? ' days left' : ' day left') : 'TODAY'])];
    for (const [m, d, text] of hits)
      if (shift(date, m, d) === today) due.push(`${name}: ${label} ${date}${raw.endsWith('?') ? ' (?)' : ''}, ${text}`);
  }
const quotes = list('Q');
const quote = quotes[Math.floor(Date.parse(today) / 864e5) % quotes.length];
const payload = JSON.stringify({ title: due.length ? `${due.length} exam alert(s)` : 'Today’s motivation', body: [...due, quote].join('\n') });
if (process.env.DRY) { console.log(payload); process.exit(0); }
const { default: push } = await import('web-push');
push.setVapidDetails('https://github.com', process.env.VAPID_PUBLIC, process.env.VAPID_PRIVATE);
let subs;
try { subs = JSON.parse('[' + process.env.SUBSCRIPTIONS + ']'); }
catch { throw new Error('SUBSCRIPTIONS is not valid. Separate devices with commas.'); }
if (!subs.length) throw new Error('No devices in SUBSCRIPTIONS.');
for (const s of subs) await push.sendNotification(s, payload, { TTL: 86400 }).catch(e => { console.error('Device failed', e.statusCode); process.exitCode = 1; });
