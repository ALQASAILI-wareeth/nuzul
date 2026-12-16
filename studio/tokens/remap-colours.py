#!/usr/bin/env python3
"""NUZUL v2 Stage 1 (16 Dec 2026): one-time rewrite of colour literals onto the design tokens.

* CSS files and inline <style> blocks: every colour literal becomes a token variable
  (#RRGGBB -> var(--nz-p-<name>), rgba(r,g,b,a) -> rgb(var(--nz-p-<name>-rgb) / a)); inside url(data:...) the
  literal stays a literal (CSS variables do not work there) but becomes the mapped palette value.
* Scripts and HTML outside <style> (style attributes, inline scripts, JS-built CSS and data): the literal becomes the
  mapped palette value (#RRGGBB or rgba(R,G,B,a)), because those strings are also used outside CSS.
* The logo mark (three fills in the header SVG) is never touched: the brand is fixed.
Mapping: studio/tokens/legacy-colours.json. Usage: python3 -I studio/tokens/remap-colours.py <file>...
"""
import json
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
TOK = json.loads((HERE / 'tokens.json').read_text(encoding='utf-8'))
NAMES = {}
for grp in ('palette', 'state', 'gradient'):
    for k, v in TOK['color'][grp].items():
        if not k.startswith('$'):
            NAMES[k] = v.upper()
TABLE = {}
for g, v in json.loads((HERE / 'legacy-colours.json').read_text(encoding='utf-8')).items():
    if not g.startswith('$'):
        TABLE.update(v)
LOGO = ('<rect x="3" y="13" width="26" height="17" rx="3.2" fill="#0062A8"/><path d="M16 2.5 1.5 14.5h29L16 2.5Z" '
        'fill="#00C2D1"/><rect x="12.8" y="19.5" width="6.4" height="10.5" rx="1.6" fill="#FFB238"/>')
HEX = r'(?<![\w#-])#([0-9A-Fa-f]{6}|[0-9A-Fa-f]{3})(?![\w-])'
ENC = r'%23([0-9A-Fa-f]{6}|[0-9A-Fa-f]{3})(?![0-9A-Za-z])'
RGB = r'rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+%?)\s*)?\)'
COLOR_WORDS = r'(?<![\w-])(white|black)(?![\w-])'


def full(h):
    h = h.upper()
    return h if len(h) == 6 else ''.join(c * 2 for c in h)


def name_for_hex(h):
    key = '#' + full(h)
    if key not in TABLE:
        raise SystemExit('no mapping for ' + key)
    return TABLE[key]


def name_for_rgb(r, g, b):
    key = 'rgb(%d,%d,%d)' % (r, g, b)
    if key in TABLE:
        return TABLE[key]
    return name_for_hex('%02X%02X%02X' % (r, g, b))


def rgb_of(name):
    h = NAMES[name]
    return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))


def alpha_txt(a):
    if a is None:
        return None
    if a.endswith('%'):
        a = str(float(a[:-1]) / 100)
    v = float(a)
    if v >= 1:
        return None
    s = ('%.3f' % v).rstrip('0').rstrip('.')
    return s[1:] if s.startswith('0.') else s


def css_value(text):
    """Rewrite literals inside CSS (declaration text), keeping url(...) literal-but-mapped."""
    out, pos = [], 0
    for m in re.finditer(r'url\((?:"[^"]*"|\'[^\']*\'|[^)]*)\)', text):
        out.append(css_plain(text[pos:m.start()]))
        out.append(literal(m.group(0)))
        pos = m.end()
    out.append(css_plain(text[pos:]))
    return ''.join(out)


def css_plain(t):
    t = re.sub(HEX, lambda m: 'var(--nz-p-%s)' % name_for_hex(m.group(1)), t)

    def rgb(m):
        n = name_for_rgb(int(m.group(1)), int(m.group(2)), int(m.group(3)))
        a = alpha_txt(m.group(4))
        return 'var(--nz-p-%s)' % n if a is None else 'rgb(var(--nz-p-%s-rgb) / %s)' % (n, a)
    t = re.sub(RGB, rgb, t)
    return t


def literal(t):
    t = re.sub(HEX, lambda m: NAMES[name_for_hex(m.group(1))], t)
    t = re.sub(ENC, lambda m: '%23' + NAMES[name_for_hex(m.group(1))][1:], t)

    def rgb(m):
        n = name_for_rgb(int(m.group(1)), int(m.group(2)), int(m.group(3)))
        a = alpha_txt(m.group(4))
        r, g, b = rgb_of(n)
        return NAMES[n] if a is None else 'rgba(%d,%d,%d,%s)' % (r, g, b, a)
    return re.sub(RGB, rgb, t)


def css_block(css):
    """Only declaration values change (never selectors): text after ':' up to ';' or '}' inside braces."""
    out, i, depth = [], 0, 0
    # walk the text; inside a declaration block rewrite each 'prop:value' value
    tokens = re.split(r'([{};])', css)
    prelude = True
    for tok in tokens:
        if tok == '{':
            depth += 1
            out.append(tok)
            continue
        if tok in ('}', ';'):
            if tok == '}':
                depth -= 1
            out.append(tok)
            continue
        # a chunk between braces/semicolons: either a selector/at-rule prelude or a declaration
        if depth > 0 and ':' in tok and not re.match(r'\s*(@|[^:{]*\{)', tok) and not tok.strip().startswith('/*'):
            # a declaration (or a selector containing ':' such as a:hover before '{' — those end with '{', handled by split)
            prop, _, val = tok.partition(':')
            if re.fullmatch(r'\s*(--)?[\w-]+\s*', prop) or re.fullmatch(r'\s*(/\*.*?\*/\s*)+(--)?[\w-]+\s*', prop, re.S):
                out.append(prop + ':' + css_value(val))
                continue
        out.append(tok)
    return ''.join(out)


def rewrite_html(s):
    s = s.replace(LOGO, '\0LOGO\0')
    parts, pos = [], 0
    for m in re.finditer(r'(<style[^>]*>)(.*?)(</style>)', s, re.S):
        parts.append(literal(s[pos:m.start()]))
        parts.append(m.group(1) + css_block(m.group(2)) + m.group(3))
        pos = m.end()
    parts.append(literal(s[pos:]))
    return ''.join(parts).replace('\0LOGO\0', LOGO)


def main():
    for f in sys.argv[1:]:
        p = Path(f)
        s = p.read_text(encoding='utf-8')
        if p.suffix == '.css':
            n = css_block(s)
        elif p.suffix == '.html':
            n = rewrite_html(s)
        else:
            n = literal(s)
        if n != s:
            p.write_text(n, encoding='utf-8')
            print('rewrote', f)


if __name__ == '__main__':
    main()
