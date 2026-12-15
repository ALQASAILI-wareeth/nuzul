#!/usr/bin/env python3
"""E1 task 2: fetch every published file of the release from https://nuzultravel.com
with GET (at most 4 at a time, cache-busting ?nzv=<timestamp>), save the decoded bytes
into E1/live_mirror/<path>, and compare SHA-256 with release/<path>.

Usage:
  python3 -I live_fetch.py published   # every file in logs/published_set.json
  python3 -I live_fetch.py excluded    # every excluded path (expect 404, body not saved in mirror)
  python3 -I live_fetch.py paths p1 p2 # arbitrary extra paths (saved under logs/extra_fetch/)
Redirects are NOT followed (a 3xx is recorded as such).
"""
import gzip, hashlib, json, os, sys, time, urllib.parse, urllib.request, zlib
from concurrent.futures import ThreadPoolExecutor

E1 = '/home/claude/post_2026-12-14/E1'
# NZ_REF / NZ_SET: compare the live site with another tree (e.g. after a rollback), see ROLLBACK-RUNBOOK.md
REL = os.environ.get('NZ_REF', '/home/claude/post_2026-12-14/release')
HOST = 'https://nuzultravel.com'
UA = 'NUZUL-postmerge-verifier/1.0 (read-only release check)'
KEEP = ['content-type', 'cache-control', 'etag', 'last-modified', 'content-encoding', 'server',
        'content-length', 'age', 'x-cache', 'via', 'vary', 'expires', 'access-control-allow-origin',
        'x-github-request-id', 'location', 'strict-transport-security', 'x-frame-options',
        'content-security-policy', 'referrer-policy', 'x-content-type-options', 'cf-ray']


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


OPENER = urllib.request.build_opener(NoRedirect())


def fetch(path, ts, save_root):
    url = HOST + '/' + urllib.parse.quote(path, safe='/') + '?nzv=' + ts
    req = urllib.request.Request(url, method='GET', headers={'User-Agent': UA, 'Accept-Encoding': 'gzip, deflate'})
    rec = {'path': path, 'url': url}
    for attempt in (1, 2):
        t0 = time.time()
        try:
            try:
                resp = OPENER.open(req, timeout=120)
                status = resp.status
            except urllib.error.HTTPError as e:
                resp = e
                status = e.code
            raw = resp.read()
            hdrs = {k.lower(): v for k, v in resp.headers.items()}
            enc = hdrs.get('content-encoding', '')
            if enc == 'gzip':
                body = gzip.decompress(raw)
            elif enc == 'deflate':
                body = zlib.decompress(raw)
            else:
                body = raw
            rec.update(status=status, attempt=attempt, secs=round(time.time() - t0, 3),
                       wire_bytes=len(raw), bytes=len(body), sha256=hashlib.sha256(body).hexdigest(),
                       headers={k: hdrs[k] for k in KEEP if k in hdrs})
            if save_root and status == 200:
                dst = os.path.join(save_root, path)
                os.makedirs(os.path.dirname(dst), exist_ok=True)
                with open(dst, 'wb') as fh:
                    fh.write(body)
            if status != 200:
                rec['body_head'] = body[:160].decode('utf-8', 'replace')
            break
        except Exception as ex:  # network error: retry once, then record
            rec.update(error=repr(ex), attempt=attempt, secs=round(time.time() - t0, 3))
            time.sleep(2)
    lp = os.path.join(REL, path)
    if os.path.isfile(lp):
        rec['release_sha256'] = hashlib.sha256(open(lp, 'rb').read()).hexdigest()
        rec['release_bytes'] = os.path.getsize(lp)
        rec['match'] = (rec.get('sha256') == rec['release_sha256'] and rec.get('status') == 200)
    return rec


def main():
    mode = sys.argv[1]
    ts = time.strftime('%Y%m%d%H%M%S', time.gmtime())
    man = json.load(open(os.environ.get('NZ_SET', os.path.join(E1, 'logs/published_set.json'))))
    if mode == 'published':
        paths = [x['path'] for x in man['published']]
        save_root = os.path.join(E1, 'live_mirror')
    elif mode == 'recheck':  # same comparison, bytes not saved (keeps the first mirror untouched)
        paths = [x['path'] for x in man['published']]
        save_root = None
    elif mode == 'excluded':
        paths = [x['path'] for x in man['excluded']]
        save_root = None
    else:
        paths = sys.argv[2:]
        save_root = os.path.join(E1, 'logs/extra_fetch')
    started = time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())
    with ThreadPoolExecutor(max_workers=4) as ex:  # at most 4 requests at a time
        recs = list(ex.map(lambda p: fetch(p, ts, save_root), paths))
    finished = time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())
    out = os.path.join(E1, 'logs', 'live_fetch_%s_%s.json' % (mode, ts))
    json.dump({'mode': mode, 'nzv': ts, 'started': started, 'finished': finished, 'records': recs},
              open(out, 'w'), indent=1, ensure_ascii=False)
    st = {}
    for r in recs:
        st[r.get('status', 'ERR')] = st.get(r.get('status', 'ERR'), 0) + 1
    print('mode', mode, 'files', len(recs), 'status counts', st, 'started', started, 'finished', finished)
    if mode in ('published', 'recheck'):
        mism = [r for r in recs if not r.get('match')]
        print('matches', len(recs) - len(mism), 'non-matching', len(mism))
        for r in mism:
            print('  MISMATCH/MISSING', r['path'], r.get('status'), r.get('error', ''), r.get('bytes'), r.get('release_bytes'))
    else:
        for r in recs:
            print('  ', r.get('status', 'ERR'), r['path'], r.get('bytes'), r.get('headers', {}).get('content-type', ''), r.get('error', ''))
    print('wrote', out)


if __name__ == '__main__':
    main()
