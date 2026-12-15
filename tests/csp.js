// NUZUL — Content-Security-Policy check (no browser needed). Added with the deep audit of 14 Dec 2026.
// The pages allow only their own inline scripts, named by a sha256 hash in the CSP meta tag, instead of
// 'unsafe-inline'. So an injected <script> or onerror="…" would be blocked by the browser even if an escaping slip
// ever let one into the page.
//
// Usage:  node tests/csp.js [folder]            check every published page (exit code 1 on any failure)
//         node tests/csp.js [folder] --write    after editing an inline <script>: put the new hashes in the CSP
//
// What it checks, per page:
//   1. the page has exactly one CSP meta tag, and its script-src has no 'unsafe-inline' and no wildcard;
//   2. every inline executable <script> has its sha256 listed in script-src (otherwise the browser blocks it);
//   3. no hash is listed that matches no script (old hashes left behind);
//   4. no inline event handler (onclick="…", onerror="…" …) in the HTML, and none built as a string in any script.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const args = process.argv.slice(2);
const WRITE = args.includes('--write');
const root = path.resolve(args.find(a => !a.startsWith('--')) || path.join(__dirname, '..'));
// Root pages, and since 15 Dec 2026 the pages in published sub-folders: the destination guides under hotels/.
const walk = d => fs.existsSync(path.join(root, d)) ? fs.readdirSync(path.join(root, d), { withFileTypes: true })
  .flatMap(e => e.isDirectory() ? walk(d + '/' + e.name) : e.name.endsWith('.html') ? [d + '/' + e.name] : []).sort() : [];
const PAGES = fs.readdirSync(root).filter(f => f.endsWith('.html')).sort().concat(walk('hotels'));
const SCRIPTS = fs.readdirSync(root).filter(f => f.endsWith('.js')).sort();
const META = /<meta http-equiv="Content-Security-Policy" content="([^"]*)">/g;
const sha = s => "'sha256-" + crypto.createHash('sha256').update(s, 'utf8').digest('base64') + "'";
// Inline scripts the browser executes: no src, and no type or a JavaScript type (JSON-LD is data, not executed).
function inlineScripts(html) {
  const out = [], re = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi; let m;
  while ((m = re.exec(html))) {
    const attrs = m[1];
    if (/\bsrc\s*=/.test(attrs)) continue;
    const t = (attrs.match(/\btype\s*=\s*["']?([^"'\s>]+)/i) || [])[1];
    if (t && !/^(text\/javascript|module|application\/javascript)$/i.test(t)) continue;
    out.push(m[2].replace(/\r\n?/g, '\n'));   // the HTML parser turns CRLF/CR into LF before the browser hashes the script
  }
  return out;
}
const HANDLER_ATTR = /<[a-z][^>]*\son[a-z]+\s*=/gi;                 // onclick= … inside a tag
const HANDLER_STR = /\bon[a-z]{3,}\s*=\s*\\?["']/g;  // any on…=" or on…=' written as text, e.g. onerror=\"…\" built in a JS string
let pass = 0; const fails = []; const ok = (cond, msg) => { if (cond) pass++; else fails.push(msg); };
for (const f of PAGES) {
  const file = path.join(root, f);
  let html = fs.readFileSync(file, 'utf8');
  const metas = [...html.matchAll(META)];
  ok(metas.length === 1, f + ': expected exactly one CSP meta tag, found ' + metas.length);
  if (metas.length !== 1) continue;
  const scripts = inlineScripts(html), hashes = scripts.map(sha);
  if (WRITE) {
    const csp = metas[0][1].replace(/script-src [^;]*/, src => {
      const keep = src.split(/\s+/).slice(1).filter(x => x !== "'unsafe-inline'" && !/^'sha256-/.test(x));
      return ['script-src'].concat(keep.filter(x => x === "'self'"), [...new Set(hashes)], keep.filter(x => x !== "'self'")).join(' ');
    });
    html = html.replace(metas[0][0], '<meta http-equiv="Content-Security-Policy" content="' + csp + '">');
    fs.writeFileSync(file, html);
    console.log('wrote', f, '—', new Set(hashes).size, 'inline script hash(es)');
    metas[0][1] = csp;
  }
  const src = (metas[0][1].match(/script-src ([^;]*)/) || [, ''])[1].trim().split(/\s+/);
  ok(!src.includes("'unsafe-inline'"), f + ": script-src still allows 'unsafe-inline'");
  ok(!src.some(x => x === '*' || /^https?:$/.test(x) || x === "'unsafe-eval'"), f + ': script-src has a wildcard or unsafe-eval');
  hashes.forEach((h, i) => ok(src.includes(h), f + ': inline script #' + (i + 1) + ' is not in the CSP (would be blocked): ' + h + '  → run: node tests/csp.js --write'));
  src.filter(x => /^'sha256-/.test(x)).forEach(h => ok(hashes.includes(h), f + ': CSP lists a hash that matches no inline script: ' + h));
  const attrs = (html.replace(/<script\b[\s\S]*?<\/script>/gi, '').match(HANDLER_ATTR) || []);
  ok(attrs.length === 0, f + ': inline event handler attribute(s) in the HTML: ' + attrs.slice(0, 3).join(' | '));
  const built = scripts.join('\n').match(HANDLER_STR) || [];
  ok(built.length === 0, f + ': inline script builds an event handler attribute as text: ' + built.slice(0, 3).join(' | '));
}
for (const f of SCRIPTS) {
  const built = fs.readFileSync(path.join(root, f), 'utf8').match(HANDLER_STR) || [];
  ok(built.length === 0, f + ': builds an event handler attribute as text (blocked by the CSP): ' + built.slice(0, 3).join(' | '));
}
fails.forEach(x => console.log('FAIL', x));
console.log('total', pass + fails.length, 'pass', pass);
if (fails.length) process.exitCode = 1;
