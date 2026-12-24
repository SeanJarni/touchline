#!/usr/bin/env python3
"""Check data.json, then bake it into index.html and stamp sw.js. Run from the repo root after ANY change."""
import json,hashlib,re,sys,pathlib,datetime
R=pathlib.Path(__file__).resolve().parent.parent
d=json.loads((R/'data.json').read_text()); bad=[]
SIZE=dict(serieA=20,serieB=20,serieCB=20,serieCC=20,serieDI=18,promA=16,promB=16,upl=16)
when=datetime.datetime.fromisoformat(d['updated'])
if when.tzinfo is None: bad.append('updated needs a UTC offset')
for k,n in SIZE.items():
    t=d['tables'].get(k)
    if not t: bad.append(k+' missing'); continue
    r=t['rows']; datetime.date.fromisoformat(t['through'])
    if len(r)!=n or len({x[0] for x in r})!=n: bad.append(f'{k}: needs {n} different clubs, has {len(r)}')
    for x in t.get('ded',{}):
        if x not in [y[0] for y in r]: bad.append(f'{k}: deduction for unknown club {x}')
    if any(a[-1]<b[-1] for a,b in zip(r,r[1:])): bad.append(k+': points not in descending order')
    if len(r[0])==8:
        for x in r:
            if x[2]+x[3]+x[4]!=x[1]: bad.append(f'{k}: {x[0]} W+D+L is not P')
            if 3*x[2]+x[3]-t.get('ded',{}).get(x[0],0)!=x[7]: bad.append(f'{k}: {x[0]} points do not match results')
        if sum(x[2] for x in r)!=sum(x[4] for x in r): bad.append(k+': total wins and losses differ')
        if sum(x[5] for x in r)!=sum(x[6] for x in r): bad.append(k+': total goals for and against differ')
for c in d['clubs']:
    if c.get('table') and c['team'] not in [x[0] for x in d['tables'][c['table']]['rows']]: bad.append(c['id']+': not found in its table')
if re.search('[\u2013\u2014]',json.dumps(d,ensure_ascii=False)): bad.append('data.json contains an en or em dash')
if bad: print('NOT BUILT\n- '+'\n- '.join(bad)); sys.exit(1)
html=(R/'tools/app.html').read_text().replace('/*BAKED*/',json.dumps(d,ensure_ascii=False,separators=(',',':')).replace('<','\\u003c'))
h=hashlib.sha256(html.encode()+(R/'main.js').read_bytes()+(R/'map.js').read_bytes()+(R/'tools/sw.src.js').read_bytes()+b''.join(p.read_bytes() for p in sorted((R/'icons').glob('*.png')))).hexdigest()[:12]
(R/'sw.js').write_text((R/'tools/sw.src.js').read_text().replace('@@V@@',h)); (R/'index.html').write_text(html.replace('@@V@@',h)); print('Built, version',h)
