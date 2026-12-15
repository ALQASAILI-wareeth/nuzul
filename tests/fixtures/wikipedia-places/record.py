# Re-records the Wikipedia answers in this folder (used by tests/audit.js, check C-N1).
# Each file keeps its exact request URL; this script asks Wikipedia again for every file, one GET at a time,
# with a User-Agent, waiting when Wikipedia answers 429. Read-only. Usage: python3 -I tests/fixtures/wikipedia-places/record.py
import json, os, sys, time, urllib.request, urllib.error
HERE = os.path.dirname(os.path.abspath(__file__))
UA = 'NUZUL-test-fixtures/1.0 (read-only, few requests; https://nuzultravel.com)'
for fn in sorted(f for f in os.listdir(HERE) if f.endswith('.json') and f != 'titles.json'):
    path = os.path.join(HERE, fn); url = json.load(open(path, encoding='utf-8'))['url']
    for attempt in range(10):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': UA}), timeout=40) as r:
                data = json.loads(r.read().decode('utf-8'))
            json.dump({'url': url, 'status': 200, 'fetched': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), 'response': data}, open(path, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
            print('ok', fn); break
        except urllib.error.HTTPError as e:
            wait = int(e.headers.get('retry-after') or 30) + 15; print(fn, 'HTTP', e.code, 'waiting', wait); time.sleep(wait)
    time.sleep(20)
