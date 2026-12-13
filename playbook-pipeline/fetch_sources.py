# Download web pages (and their images) for the play researcher.
# Usage: python3 -I playbook-pipeline/fetch_sources.py private/sources <url> [<url> ...]
# Each page goes into its own folder: page.txt (readable text with [IMAGE: ...] markers),
# page.html, and img-* files (diagrams, viewable with the Read tool). Use https:// URLs.
import sys, os, re, subprocess, html, hashlib
from html.parser import HTMLParser
from urllib.parse import urljoin
out = sys.argv[1]
class P(HTMLParser):
    def __init__(s): super().__init__(); s.t=[]; s.imgs=[]; s.skip=0
    def handle_starttag(s, tag, a):
        a=dict(a)
        if tag in ('script','style','nav','footer','noscript'): s.skip+=1
        if tag=='img' and a.get('src'): s.imgs.append((a['src'], a.get('alt','')))
        if tag in ('p','br','div','li','tr','h1','h2','h3','h4','td'): s.t.append('\n')
        if tag=='img' and a.get('src'): s.t.append(f"\n[IMAGE: {os.path.basename(a['src'].split('?')[0])} alt={a.get('alt','')!r}]\n")
    def handle_endtag(s, tag):
        if tag in ('script','style','nav','footer','noscript') and s.skip: s.skip-=1
    def handle_data(s, d):
        if not s.skip: s.t.append(d)
for url in sys.argv[2:]:
    slug = re.sub(r'[^A-Za-z0-9]+','-', url.split('://',1)[1])[:80].strip('-')
    d = os.path.join(out, slug); os.makedirs(d, exist_ok=True)
    raw = os.path.join(d,'page.html')
    code = subprocess.run(['curl','-sL','--max-time','40','-o',raw,'-w','%{http_code}',url],capture_output=True,text=True).stdout
    if code!='200' or not os.path.exists(raw):
        print('FAIL',code,url); continue
    if open(raw,'rb').read(5)==b'%PDF-':
        os.rename(raw, os.path.join(d,'doc.pdf')); subprocess.run(['pdftotext','-layout',os.path.join(d,'doc.pdf'),os.path.join(d,'page.txt')])
        print('OK pdf',url,'->',d); continue
    p=P(); p.feed(open(raw,encoding='utf-8',errors='replace').read())
    txt=re.sub(r'\n\s*\n+','\n\n',html.unescape(''.join(p.t)))
    n=0
    for src,alt in p.imgs:
        if re.search(r'(logo|icon|avatar|gravatar|button|share|pixel|banner|ads?/|facebook|twitter|\.svg|\.gif$)',src,re.I): continue
        u=urljoin(url,src); name=os.path.basename(u.split('?')[0]) or hashlib.md5(u.encode()).hexdigest()
        r=subprocess.run(['curl','-sL','--max-time','30','-o',os.path.join(d,'img-'+name),'-w','%{http_code}',u],capture_output=True,text=True).stdout
        if r=='200': n+=1
    open(os.path.join(d,'page.txt'),'w').write(f"SOURCE URL: {url}\n\n"+txt)
    print('OK',url,'->',d,f'({len(txt)} chars, {n} images)')
