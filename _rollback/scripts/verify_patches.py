#!/usr/bin/env python3
"""Check each tier-(b) code-only patch: (1) every line it removes was ADDED by PR #43 (875f240..700ce63) and every
line it adds existed in 875f240 (so it is a pure partial revert); (2) on its branch, the security fixes are still there."""
import subprocess, re, sys, glob, os
E1='/home/claude/post_2026-12-14/E1'; R=E1+'/repo'
def git(*a): return subprocess.run(['git','-C',R]+list(a),check=True,capture_output=True,text=True).stdout
pr = git('diff','875f240','700ce63')
pr_added=set(); pr_removed=set()
for l in pr.splitlines():
    if l.startswith('+') and not l.startswith('+++'): pr_added.add(l[1:])
    elif l.startswith('-') and not l.startswith('---'): pr_removed.add(l[1:])
SEC = [  # (file, regex, description) that must still hold on every branch
 ('search.js', r'function nullMap\(o\)', 'A-01 nullMap in search.js'),
 ('search.js', r'var STOP = nullMap\(', 'A-01 STOP null map'),
 ('partners.js', r"S22_CITY = Object\.assign\(Object\.create\(null\)", 'A-01 partners.js null maps'),
 ('results.html', r'\[DEST, HG, ALIAS\]\.forEach\(o => Object\.setPrototypeOf\(o, null\)\)', 'A-01 results.html null prototypes'),
 ('results.html', r"document\.addEventListener\('error', e =>", 'error listener for hotel photos (no onerror)'),
 ('results.html', r"getElementById\('eform'\)\.addEventListener\('submit'", 'eform submit listener (no onsubmit)'),
 ('index.html', r"getElementById\('sform'\)\.addEventListener\('submit'", 'sform submit listener (no onsubmit)'),
 ('polish.js', r'el\.lastChild\.textContent = t\.slice', 'A-10 textContent in polish.js'),
]
ok_all=True
for p in sorted(glob.glob(E1+'/rollback/b*.patch')):
    name=os.path.basename(p)[:-6]; txt=open(p,encoding='utf-8').read()
    body=txt[txt.index('diff --git'):]
    rem=[l[1:] for l in body.splitlines() if l.startswith('-') and not l.startswith('---')]
    add=[l[1:] for l in body.splitlines() if l.startswith('+') and not l.startswith('+++')]
    bad_rem=[l for l in rem if l not in pr_added]
    bad_add=[l for l in add if l not in pr_removed]
    # an added line that is NOT a removed PR line must at least exist verbatim in the 875f240 file (e.g. whole-file restore)
    files=re.findall(r'^diff --git a/(\S+) ', body, re.M)
    base_txt='\n'.join(git('show','875f240:'+f) for f in files)
    bad_add=[l for l in bad_add if l not in base_txt.splitlines()]
    br='rollback/'+name
    sec=[]
    for f,rx,d in SEC:
        s=git('show',br+':'+f)
        if not re.search(rx,s): sec.append(d)
    csp_unsafe=[f for f in ['index.html','results.html','guide.html','privacy.html','404.html'] if re.search(r"script-src[^;]*'unsafe-inline'", git('show',br+':'+f))]
    ref=[f for f in ['index.html','results.html','guide.html','privacy.html','404.html'] if 'name="referrer" content="strict-origin-when-cross-origin"' not in git('show',br+':'+f)]
    status='OK' if not (bad_rem or bad_add or sec or csp_unsafe or ref) else 'PROBLEM'
    if status!='OK': ok_all=False
    print('%-28s %s  files=%s  -%d/+%d lines; not-a-revert: removed=%d added=%d; security missing=%s; unsafe-inline=%s; referrer missing=%s'%(name,status,','.join(files),len(rem),len(add),len(bad_rem),len(bad_add),sec or '-',csp_unsafe or '-',ref or '-'))
    for l in (bad_rem+bad_add)[:5]: print('     !', l[:150])
print('ALL OK' if ok_all else 'SOME PROBLEMS')
