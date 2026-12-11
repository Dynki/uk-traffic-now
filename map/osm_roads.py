import json, math, sys

import os
HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, '.cache', 'osm_roads.json')
OUT = os.path.join(HERE, 'roads_groups.json')
TOL = float(sys.argv[1]) if len(sys.argv) > 1 else 0.35
Q = float(sys.argv[2]) if len(sys.argv) > 2 else 0.5

def P(lon, lat):
    return ((lon + 10.8) * 58.07, (61.0 - lat) * 100.0)

def km(a, b):
    dx = (a[0] - b[0]) * 111.32 * math.cos(math.radians(54.5)); dy = (a[1] - b[1]) * 110.6
    return math.hypot(dx, dy)

# Sample traffic picture: (ref, lon, lat, radius_km, status); first match wins.
Z = [
 ('M25',0.25,51.52,12,'queue'),('M25',-0.2,51.28,20,'slow'),
 ('M1',-1.22,52.60,25,'slow'),('M1',-0.60,51.95,45,'busy'),
 ('M6',-2.16,52.89,13,'queue'),('M6',-1.95,52.58,15,'slow'),('M6',-1.50,52.46,18,'busy'),('M6',-2.35,53.20,25,'slow'),('M6',-2.60,53.60,22,'busy'),
 ('M62',-2.00,53.63,9,'queue'),('M62',-2.30,53.50,15,'slow'),('M62',-1.70,53.70,14,'slow'),('M62',-2.75,53.42,12,'busy'),
 ('M8',-4.20,55.86,10,'slow'),
 ('M4',-2.70,51.57,9,'queue'),('M4',-3.05,51.56,12,'slow'),('M4',-0.65,51.48,25,'busy'),
 ('M5',-2.40,51.70,20,'slow'),('M5',-2.10,52.25,35,'busy'),
 ('M40',-0.70,51.60,20,'busy'),('M3',-0.80,51.33,20,'busy'),('M11',0.15,51.75,25,'busy'),
 ('A12',0.60,51.80,30,'slow'),('A14',-0.05,52.30,10,'queue'),('A64',-1.30,53.88,15,'busy'),
 ('A1(M)',-0.20,51.85,25,'busy'),('A1(M)',-1.60,54.90,12,'busy'),('A1',-1.62,54.93,8,'busy'),
 ('A406',-0.15,51.58,25,'slow'),('A13',0.10,51.52,15,'busy'),('A2',0.15,51.45,15,'busy'),('A40',-0.30,51.53,10,'slow'),
 ('A57',-2.10,53.45,10,'busy'),('A38(M)',-1.88,52.50,5,'slow'),('A38',-1.88,52.48,8,'busy'),
]
DEFAULT = {'M25':'busy','M60':'slow','M42':'slow','M27':'slow','M23':'busy','M20':'busy','A14':'busy','A303':'busy','A34':'busy','M56':'busy','M53':'busy','M61':'busy','M602':'slow','A282':'queue'}

def status(ref, mid):
    lon, lat = mid
    if lon < -5.4 and lat > 53.95:
        return 'nodata'
    for zr, zl, za, rk, st in Z:
        if ref == zr and km((zl, za), mid) <= rk:
            return st
    if ref in DEFAULT:
        return DEFAULT[ref]
    # urban slow-down near big cities for any unlisted road
    for c, r in [((-0.12,51.51),12),((-2.24,53.48),6),((-1.90,52.48),6),((-4.25,55.86),4)]:
        if km(c, mid) < r:
            return 'busy'
    return 'free'

def rdp(pts, eps):
    if len(pts) < 3:
        return pts
    a, b = pts[0], pts[-1]
    dx, dy = b[0] - a[0], b[1] - a[1]
    L = math.hypot(dx, dy) or 1e-9
    imax, dmax = 0, -1
    for i in range(1, len(pts) - 1):
        p = pts[i]
        d = abs(dy * p[0] - dx * p[1] + b[0] * a[1] - b[1] * a[0]) / L if L > 1e-9 else math.hypot(p[0]-a[0], p[1]-a[1])
        if d > dmax:
            imax, dmax = i, d
    if dmax > eps:
        return rdp(pts[:imax + 1], eps)[:-1] + rdp(pts[imax:], eps)
    return [a, b]

d = json.load(open(SRC))
segs = {}   # (tier,status) -> set of quantised undirected segments
refpts = {} # ref -> list of (x,y) for shield snapping
for e in d['elements']:
    g = e.get('geometry')
    if not g or len(g) < 2:
        continue
    t = e['tags']
    tier = 'm' if t.get('highway') == 'motorway' else 'a'
    ref = (t.get('ref') or '').split(';')[0].strip().replace(' ', '')
    lonlat = [(p['lon'], p['lat']) for p in g]
    st = status(ref, lonlat[len(lonlat) // 2])
    xy = rdp([P(*p) for p in lonlat], TOL)
    qp = []
    for x, y in xy:
        q = (round(x / Q) * Q, round(y / Q) * Q)
        if not qp or qp[-1] != q:
            qp.append(q)
    if ref:
        refpts.setdefault(ref, []).extend(qp[::2])
    s = segs.setdefault((tier, st), set())
    for a, b in zip(qp, qp[1:]):
        s.add((a, b) if a <= b else (b, a))

# motorway segments win over trunk duplicates; worse status wins over better for same segment
rank = {'queue': 0, 'slow': 1, 'busy': 2, 'free': 3, 'nodata': 4}
owner = {}
for (tier, st), s in segs.items():
    for sg in s:
        cur = owner.get(sg)
        key = (0 if tier == 'm' else 1, rank[st])
        if cur is None or key < cur[0]:
            owner[sg] = (key, tier, st)
groups = {}
for sg, (_, tier, st) in owner.items():
    groups.setdefault(tier + '|' + st, []).append(sg)

def fmt(v):
    return ('%.1f' % v).rstrip('0').rstrip('.')

def chain(sgs):
    adj = {}
    for a, b in sgs:
        adj.setdefault(a, []).append(b); adj.setdefault(b, []).append(a)
    used = set(); out = []
    def walk(start):
        line = [start]; cur = start
        while True:
            nxt = None
            for n in adj[cur]:
                k = (cur, n) if cur <= n else (n, cur)
                if k not in used:
                    used.add(k); nxt = n; break
            if nxt is None:
                return line
            line.append(nxt); cur = nxt
    starts = [p for p in adj if len(adj[p]) % 2 == 1] + list(adj)
    for p in starts:
        while any(((p, n) if p <= n else (n, p)) not in used for n in adj[p]):
            out.append(walk(p))
    return out

res = {}
total = 0
for k, sgs in groups.items():
    lines = chain(sgs)
    dstr = ''.join('M' + 'L'.join(fmt(x) + ' ' + fmt(y) for x, y in ln) for ln in lines)
    res[k] = dstr
    total += len(dstr)
json.dump({'groups': res, 'refpts': refpts}, open(OUT, 'w'))
print('segments', len(owner), 'path chars', total, {k: len(v) for k, v in res.items()})
