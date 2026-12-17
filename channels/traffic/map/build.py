import json, math, random, os
HERE = os.path.dirname(os.path.abspath(__file__))

SRC = os.path.join(HERE, '.cache', 'ne50.geojson')
TPL = os.path.join(HERE, 'template.html')
OUT = os.path.join(HERE, 'build', 'Main.dc.html')

def P(lon, lat):
    return ((lon + 10.8) * 58.07, (61.0 - lat) * 100.0)

def f(v):
    return ('%.1f' % v).rstrip('0').rstrip('.')

# ---------- land ----------
CLIP = (-14.0, 47.0, 10.0, 63.0)

def clip(ring):
    x0, y0, x1, y1 = CLIP
    def cut(pts, inside, inter):
        out = []
        for i in range(len(pts)):
            a, b = pts[i - 1], pts[i]
            if inside(b):
                if not inside(a):
                    out.append(inter(a, b))
                out.append(b)
            elif inside(a):
                out.append(inter(a, b))
        return out
    def ix(a, b, x):
        t = (x - a[0]) / (b[0] - a[0]); return (x, a[1] + t * (b[1] - a[1]))
    def iy(a, b, y):
        t = (y - a[1]) / (b[1] - a[1]); return (a[0] + t * (b[0] - a[0]), y)
    pts = ring
    for inside, inter in [
        (lambda p: p[0] >= x0, lambda a, b: ix(a, b, x0)),
        (lambda p: p[0] <= x1, lambda a, b: ix(a, b, x1)),
        (lambda p: p[1] >= y0, lambda a, b: iy(a, b, y0)),
        (lambda p: p[1] <= y1, lambda a, b: iy(a, b, y1)),
    ]:
        if not pts:
            break
        pts = cut(pts, inside, inter)
    return pts

def ring_path(ring):
    pts = clip([tuple(p[:2]) for p in ring])
    if len(pts) < 3:
        return ''
    xy = [P(*p) for p in pts]
    area = 0
    for i in range(len(xy)):
        area += xy[i - 1][0] * xy[i][1] - xy[i][0] * xy[i - 1][1]
    if abs(area) / 2 < 3:
        return ''
    out, last = [], None
    for x, y in xy:
        s = (f(x), f(y))
        if s != last:
            out.append(s)
            last = s
    return 'M' + 'L'.join(a + ' ' + b for a, b in out) + 'Z'

d = json.load(open(SRC))
UK = {'United Kingdom', 'Isle of Man', 'Jersey', 'Guernsey'}
OTHER = {'Ireland', 'France', 'Belgium', 'Netherlands', 'Germany', 'Denmark', 'Norway', 'Faroe Islands'}
uk_d, other_d = [], []
for feat in d['features']:
    n = feat['properties'].get('ADMIN')
    if n not in UK and n not in OTHER:
        continue
    g = feat['geometry']
    polys = g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']]
    for poly in polys:
        for ring in poly[:1]:
            p = ring_path(ring)
            if p:
                (uk_d if n in UK else other_d).append(p)

LIGHTS = [((-0.12,51.51),46),((-1.90,52.48),26),((-2.24,53.48),26),((-4.25,55.86),20),((-1.55,53.80),20),((-2.98,53.41),18),((-1.61,54.97),18),((-1.47,53.38),14),((-2.59,51.45),15),((-3.19,55.95),15),((-3.18,51.48),13),((-5.93,54.60),14),((-1.15,52.95),13),((-1.13,52.64),11),((-1.40,50.90),11),((-0.33,53.74),10),((-2.10,57.15),10),((-4.14,50.38),9),((1.30,52.63),9),((-1.51,52.41),10),((-2.18,53.0),10),((-0.14,50.83),10),((-1.09,50.80),10),((-0.97,51.45),9),((-2.97,56.46),9),((-4.22,57.48),8),((-3.94,51.62),9),((-1.08,53.96),8)]
lights = '<defs><radialGradient id="citylight"><stop offset="0" stop-color="#FFB547" stop-opacity=".28"/><stop offset=".45" stop-color="#FF8A2F" stop-opacity=".09"/><stop offset="1" stop-color="#FF8A2F" stop-opacity="0"/></radialGradient></defs><g fill="url(#citylight)">' + ''.join('<circle cx="%s" cy="%s" r="%s"/>' % (f(P(*c)[0]), f(P(*c)[1]), r) for c, r in LIGHTS) + '</g>'
land = ('<path d="%s" fill="#090D12" stroke="#141B22" stroke-width="1" vector-effect="non-scaling-stroke"/>\n'
        '<path d="%s" fill="#0F161D" stroke="#2B4654" stroke-width="1.2" vector-effect="non-scaling-stroke"/>'
        % (''.join(other_d), ''.join(uk_d))) + '\n' + lights

# ---------- roads: (tier, status, points) ----------
F, B, S, Q, N = 'free', 'busy', 'slow', 'queue', 'nodata'
R = [
 # M25 ring (clockwise from Heathrow)
 ('m', B, [(-0.50,51.47),(-0.47,51.62),(-0.33,51.70),(-0.10,51.71),(0.10,51.68),(0.25,51.58)]),
 ('m', Q, [(0.25,51.58),(0.25,51.46),(0.15,51.33)]),
 ('m', S, [(0.15,51.33),(-0.10,51.27),(-0.33,51.27),(-0.50,51.36),(-0.50,51.47)]),
 # M1
 ('m', B, [(-0.22,51.58),(-0.37,51.71),(-0.42,51.88),(-0.75,52.04),(-0.95,52.21),(-1.20,52.40)]),
 ('m', S, [(-1.20,52.40),(-1.17,52.62),(-1.29,52.84)]),
 ('m', F, [(-1.29,52.84),(-1.26,52.99),(-1.33,53.20),(-1.38,53.39),(-1.45,53.60),(-1.52,53.75)]),
 # M6 + M74
 ('m', B, [(-1.20,52.40),(-1.47,52.45),(-1.70,52.50),(-1.85,52.52)]),
 ('m', S, [(-1.85,52.52),(-2.02,52.59),(-2.10,52.80)]),
 ('m', Q, [(-2.10,52.80),(-2.22,52.98)]),
 ('m', S, [(-2.22,52.98),(-2.37,53.30),(-2.52,53.42)]),
 ('m', B, [(-2.52,53.42),(-2.62,53.55),(-2.68,53.79)]),
 ('m', F, [(-2.68,53.79),(-2.78,54.04),(-2.70,54.25),(-2.64,54.50),(-2.74,54.66),(-2.93,54.90),(-3.06,55.00),(-3.36,55.12),(-3.43,55.33),(-3.70,55.50),(-4.04,55.78),(-4.20,55.85)]),
 # M8, M80, M9, M90, M77
 ('m', S, [(-4.30,55.86),(-4.20,55.85),(-3.98,55.86)]),
 ('m', F, [(-3.98,55.86),(-3.52,55.89),(-3.30,55.93)]),
 ('m', F, [(-4.20,55.87),(-4.05,55.97),(-3.94,56.12)]),
 ('m', F, [(-3.38,55.95),(-3.60,56.00),(-3.94,56.12)]),
 ('m', F, [(-3.40,55.98),(-3.40,56.03),(-3.42,56.20),(-3.43,56.40)]),
 ('m', F, [(-4.30,55.84),(-4.50,55.61),(-4.63,55.46)]),
 # A9, A90, A96, A82
 ('a', F, [(-3.43,56.40),(-3.73,56.70),(-4.05,56.85),(-3.83,57.19),(-4.22,57.48)]),
 ('a', F, [(-3.43,56.40),(-2.97,56.46),(-2.72,56.62),(-2.47,56.71),(-2.21,56.96),(-2.10,57.15)]),
 ('a', F, [(-4.22,57.48),(-3.32,57.65),(-2.78,57.45),(-2.10,57.15)]),
 ('a', F, [(-4.30,55.90),(-4.58,56.00),(-4.63,56.10),(-4.62,56.39),(-4.75,56.60),(-5.10,56.82),(-4.80,57.05),(-4.47,57.33),(-4.22,57.48)]),
 # A1 / A1(M)
 ('m', B, [(-0.22,51.76),(-0.20,51.90),(-0.27,52.20),(-0.25,52.57)]),
 ('m', F, [(-0.25,52.57),(-0.64,52.91),(-0.81,53.08),(-1.13,53.52),(-1.38,53.93),(-1.67,54.44),(-1.57,54.78)]),
 ('m', B, [(-1.57,54.78),(-1.61,54.97)]),
 ('a', F, [(-1.61,54.97),(-1.69,55.17),(-1.80,55.45),(-2.00,55.77),(-2.52,56.00),(-2.85,55.97),(-3.15,55.94)]),
 # M62, M60
 ('m', B, [(-2.95,53.41),(-2.75,53.42),(-2.55,53.42)]),
 ('m', S, [(-2.55,53.42),(-2.40,53.47),(-2.30,53.52),(-2.15,53.62)]),
 ('m', Q, [(-2.15,53.62),(-1.95,53.63)]),
 ('m', S, [(-1.95,53.63),(-1.75,53.70),(-1.50,53.72)]),
 ('m', F, [(-1.50,53.72),(-1.20,53.71),(-0.90,53.70),(-0.60,53.74),(-0.35,53.74)]),
 ('m', S, [(-2.24,53.56),(-2.10,53.53),(-2.08,53.45),(-2.18,53.39),(-2.30,53.40),(-2.38,53.45),(-2.35,53.53),(-2.24,53.56)]),
 # M5
 ('m', B, [(-1.98,52.55),(-2.05,52.33),(-2.17,52.19),(-2.16,51.99),(-2.24,51.86)]),
 ('m', S, [(-2.24,51.86),(-2.40,51.70),(-2.57,51.55)]),
 ('m', F, [(-2.57,51.55),(-2.75,51.45),(-2.94,51.35),(-3.00,51.13),(-3.10,51.02),(-3.48,50.72)]),
 # A38, A30, A303
 ('a', F, [(-3.48,50.72),(-3.75,50.53),(-4.14,50.40)]),
 ('a', F, [(-3.53,50.72),(-4.00,50.74),(-4.40,50.62),(-4.72,50.47),(-5.05,50.35),(-5.22,50.23),(-5.53,50.12)]),
 ('a', B, [(-1.30,51.21),(-1.83,51.18),(-2.40,51.05),(-2.91,50.93),(-3.19,50.80),(-3.48,50.72)]),
 # M4
 ('m', B, [(-0.28,51.49),(-0.45,51.49),(-0.97,51.45)]),
 ('m', F, [(-0.97,51.45),(-1.30,51.43),(-1.75,51.53),(-2.20,51.53),(-2.57,51.55)]),
 ('m', Q, [(-2.57,51.55),(-2.70,51.57),(-2.85,51.58)]),
 ('m', S, [(-2.85,51.58),(-3.00,51.58),(-3.20,51.52)]),
 ('m', F, [(-3.20,51.52),(-3.58,51.53),(-3.92,51.66)]),
 ('a', F, [(-3.92,51.66),(-4.30,51.86),(-4.95,51.80)]),
 # M40, M42, M69, M54, M50
 ('m', B, [(-0.45,51.57),(-0.75,51.62),(-1.00,51.68)]),
 ('m', F, [(-1.00,51.68),(-1.18,51.75),(-1.32,52.06),(-1.58,52.28),(-1.80,52.38)]),
 ('m', S, [(-2.05,52.33),(-1.80,52.38),(-1.72,52.45),(-1.65,52.62),(-1.47,52.75),(-1.30,52.83)]),
 ('m', F, [(-1.47,52.45),(-1.20,52.58)]),
 ('m', F, [(-2.05,52.63),(-2.45,52.68),(-2.75,52.71)]),
 ('m', F, [(-2.16,52.03),(-2.58,51.91),('a')] if False else [(-2.16,52.03),(-2.58,51.91)]),
 ('a', F, [(-2.58,51.91),(-2.71,51.81),(-2.85,51.70),(-2.98,51.60)]),
 # M3, M27, M23, M20, M2, M11, A12, A14, A11, A47, A34
 ('m', B, [(-0.52,51.40),(-0.80,51.33),(-1.08,51.27)]),
 ('m', F, [(-1.08,51.27),(-1.30,51.06),(-1.40,50.93)]),
 ('m', S, [(-1.55,50.93),(-1.40,50.93),(-1.20,50.87),(-1.07,50.85)]),
 ('m', B, [(-0.15,51.27),(-0.17,51.15),(-0.18,51.00),(-0.14,50.83)]),
 ('m', B, [(0.17,51.39),(0.52,51.27),(0.87,51.15),(1.17,51.09),(1.31,51.13)]),
 ('a', F, [(0.22,51.44),(0.50,51.38),(0.80,51.32),(1.08,51.28),(1.31,51.13)]),
 ('m', B, [(0.02,51.60),(0.13,51.68),(0.13,51.77),(0.24,51.88),(0.18,52.05),(0.10,52.20)]),
 ('a', S, [(0.25,51.62),(0.47,51.73),(0.90,51.89),(1.15,52.06)]),
 ('a', B, [(1.33,51.96),(1.12,52.06),(0.71,52.25),(0.10,52.25)]),
 ('a', Q, [(0.10,52.25),(-0.19,52.33)]),
 ('a', B, [(-0.19,52.33),(-0.72,52.40),(-1.20,52.40)]),
 ('a', F, [(0.20,52.05),(0.50,52.25),(0.75,52.41),(1.28,52.62)]),
 ('a', F, [(1.28,52.62),(0.40,52.75),(-0.25,52.57)]),
 ('a', B, [(-1.30,51.06),(-1.31,51.40),(-1.25,51.75)]),
 # M18, M180, A64, A66, A69, A19
 ('m', F, [(-1.30,53.43),(-1.13,53.52),(-0.65,53.58),(-0.08,53.57)]),
 ('a', B, [(-1.50,53.80),(-1.08,53.96)]),
 ('a', F, [(-1.08,53.96),(-0.40,54.28)]),
 ('a', F, [(-1.23,54.57),(-1.67,54.44),(-2.20,54.52),(-2.74,54.66)]),
 ('a', F, [(-2.93,54.90),(-2.50,54.95),(-2.10,54.97),(-1.61,54.97)]),
 # North West extras: M56, M53, A55, M61, M65, M55, M58
 ('m', B, [(-2.30,53.40),(-2.48,53.36),(-2.75,53.28),(-2.89,53.19)]),
 ('m', B, [(-2.89,53.19),(-2.95,53.30),(-3.03,53.39)]),
 ('a', F, [(-2.89,53.19),(-3.10,53.22),(-3.49,53.32),(-3.72,53.29),(-4.13,53.23),(-4.40,53.26),(-4.63,53.31)]),
 ('m', B, [(-2.40,53.55),(-2.52,53.65),(-2.65,53.75)]),
 ('m', F, [(-2.60,53.73),(-2.48,53.75),(-2.24,53.79),(-2.17,53.86)]),
 ('m', F, [(-2.70,53.79),(-3.03,53.81)]),
 # Wales A470
 ('a', F, [(-3.20,51.52),(-3.38,51.75),(-3.39,51.95),(-3.40,52.15),(-3.55,52.40),(-3.88,52.74),(-3.80,53.05),(-3.83,53.28)]),
 # Northern Ireland: no open live speed feed
 ('m', N, [(-5.95,54.59),(-6.04,54.51),(-6.40,54.47),(-6.77,54.50)]),
 ('m', N, [(-5.95,54.59),(-6.10,54.66),(-6.22,54.72),(-6.28,54.86)]),
 ('a', N, [(-6.22,54.72),(-6.60,54.85),(-6.95,54.92),(-7.31,55.00)]),
 ('a', N, [(-6.04,54.51),(-6.20,54.35),(-6.34,54.18)]),
]

COL = {F: '#38A8F5', B: '#FFB547', S: '#FF7A2F', Q: '#FF3D55', N: '#5F6B77'}
DUR = {F: '.9s', B: '1.8s', S: '3.4s', Q: '7s'}

def poly(pts):
    xy = [P(*p) for p in pts]
    return 'M' + 'L'.join(f(x) + ' ' + f(y) for x, y in xy)

groups = {}
for tier, st, pts in R:
    groups.setdefault((tier, st), []).append(poly(pts))

ve = 'vector-effect="non-scaling-stroke"'
# Real road geometry from OpenStreetMap (see osm_roads.py)
OSM = json.load(open(os.path.join(HERE, 'roads_groups.json')))
defs, casing, colour, flow, glow = [], [], [], [], []
for tier in ('a', 'm'):
    for st in (N, F, B, S, Q):
        key = tier + '|' + st
        if key not in OSM['groups']:
            continue
        rid = 'rd-%s-%s' % (tier, st)
        defs.append('<path id="%s" d="%s" %s/>' % (rid, OSM['groups'][key], ve))
        w = 'w' + tier
        casing.append('<use href="#%s" stroke="#03060A" stroke-width="{{%sCase}}"/>' % (rid, w))
        if not (tier == 'a' and st == F):
            glow.append('<use href="#%s" stroke="%s" stroke-opacity=".18" stroke-width="{{%sGlow}}"/>' % (rid, COL[st], w))
        colour.append('<use href="#%s" stroke="%s" stroke-width="{{%s}}"/>' % (rid, '#1E5A80' if (tier == 'a' and st == F) else COL[st], w))
        if st != N and not (tier == 'a' and st == F):
            flow.append('<use class="flow" href="#%s" stroke="#FFFFFF" stroke-opacity=".92" stroke-width="{{%sFlow}}" style="animation-duration: %s"/>' % (rid, w, DUR[st]))
roads = ('<defs>' + ''.join(defs) + '</defs>\n<g fill="none" stroke-linecap="round" stroke-linejoin="round">\n' +
         '\n'.join(glow + casing + colour) + '\n</g>')
# Moving dashes live in their own thin SVG layer so the browser only repaints them, not the whole map.
roads_flow = '<g fill="none" stroke-linecap="round" stroke-linejoin="round">\n' + '\n'.join(flow) + '\n</g>'

# snap shield labels onto the real road with that ref
def snap(ref, lon, lat):
    x, y = P(lon, lat)
    pts = OSM['refpts'].get(ref.replace(' ', ''))
    if not pts:
        return None
    bx, by = min(pts, key=lambda p: (p[0] - x) ** 2 + (p[1] - y) ** 2)
    if (bx - x) ** 2 + (by - y) ** 2 > 60 ** 2:
        return None
    return bx, by

# ---------- buses (England only, Bus Open Data) ----------
random.seed(7)
BUS = [((-0.12,51.51),70,0.13),((-1.90,52.48),22,0.06),((-2.24,53.48),24,0.07),((-1.55,53.80),12,0.05),
       ((-2.98,53.41),12,0.05),((-1.61,54.97),12,0.05),((-2.59,51.45),10,0.04),((-1.47,53.38),9,0.04),
       ((-1.15,52.95),8,0.04),((-1.13,52.64),6,0.03),((-1.40,50.91),6,0.03),((-0.14,50.83),6,0.03),
       ((1.30,52.63),4,0.03),((-4.14,50.38),4,0.03),((-0.33,53.74),5,0.03),((-1.08,53.96),4,0.03),
       ((-0.97,51.45),5,0.03),((-1.26,51.75),5,0.03),((0.12,52.20),4,0.03),((-1.51,52.41),5,0.03),
       ((-2.18,53.00),4,0.03),((-2.70,53.76),3,0.03),((-3.53,50.72),3,0.03),((-0.76,52.04),3,0.03),
       ((-1.48,52.92),4,0.03),((-1.75,53.79),5,0.03),((-1.09,50.80),4,0.03)]
dots = []
for (lon, lat), n, sp in BUS:
    for _ in range(n):
        x, y = P(lon + random.gauss(0, sp), lat + random.gauss(0, sp * 0.6))
        dots.append('<circle cx="%s" cy="%s" r="{{rb}}"/>' % (f(x), f(y)))
buses = '<g fill="#B49CFF" fill-opacity=".9">' + ''.join(dots) + '</g>'

# ---------- incidents ----------
INC = [
 ['15:12','M25','J1a–2 anticlockwise: lane 1 closed after a collision at Dartford','high',0.24,51.46],
 ['15:09','M62','J22–24 both ways: gusts over 50 mph on Saddleworth Moor, high-sided vehicles advised to avoid','high',-1.98,53.63],
 ['15:04','M4','J23–24 Prince of Wales Bridge: 40 mph limit in strong wind','med',-2.70,51.57],
 ['14:58','M6','J15–16 southbound: broken-down HGV in lane 1','high',-2.16,52.89],
 ['14:52','A14','J21–23 Huntingdon eastbound: queueing traffic','med',-0.05,52.29],
 ['14:47','M8','J15–17 Glasgow westbound: congestion after an earlier crash','med',-4.24,55.86],
 ['14:41','M1','Westlink inbound, Belfast: slow traffic at Broadway','med',-5.97,54.59],
 ['14:36','A1','Gateshead northbound: lane closed for roadworks until 20:00','low',-1.60,54.92],
 ['14:30','M27','J9–11 eastbound: queueing traffic','low',-1.20,50.87],
 ['14:22','M42','J6 NEC: heavy traffic, event at the NEC','med',-1.73,52.45],
 ['14:15','M60','J12–18 clockwise: queueing traffic','med',-2.34,53.51],
 ['14:05','M9','J1a–2: lane closed for gully clearance','low',-3.45,55.96],
 ['13:58','A470','Merthyr Tydfil northbound: temporary lights','low',-3.38,51.80],
 ['13:50','M20','J8–9 coastbound: slow traffic towards the Channel Tunnel','low',0.70,51.21],
 ['13:45','A6','Dungiven: roadworks, temporary lights','low',-6.93,54.93],
]
SEV = {'high': '#FF3D55', 'med': '#FF7A2F', 'low': '#FFB547'}
inc = []
for t, road, txt, sev, lon, lat in INC:
    x, y = P(lon, lat)
    inc.append('<circle class="pulse" cx="%s" cy="%s" r="{{ri}}" fill="none" stroke="%s" stroke-width="2" %s/>'
               '<circle cx="%s" cy="%s" r="{{ri}}" fill="%s" stroke="#FFFFFF" stroke-width="1.5" %s/>'
               % (f(x), f(y), SEV[sev], ve, f(x), f(y), SEV[sev], ve))
# Incident markers are drawn from live data at runtime (mapInc in the page script).
incs = ('<g><sc-for list="{{mapInc}}" as="m" hint-placeholder-count="6">'
        '<circle class="pulse" cx="{{m.x}}" cy="{{m.y}}" r="{{ri}}" fill="none" stroke="{{m.color}}" stroke-width="2" %s/>'
        '<circle cx="{{m.x}}" cy="{{m.y}}" r="{{ri}}" fill="{{m.color}}" stroke="#FFFFFF" stroke-width="1.5" %s/>'
        '</sc-for></g>') % (ve, ve)
inc_js = json.dumps([{'t': t, 'road': r, 'text': x, 'sev': s, 'lon': lo, 'lat': la, 'color': SEV[s]}
                     for t, r, x, s, lo, la in INC], ensure_ascii=False)

# ---------- labels ----------
T1 = [('London',-0.13,51.51,'s'),('Birmingham',-1.90,52.48,'e'),('Manchester',-2.24,53.48,'e'),('Leeds',-1.55,53.80,'s'),
      ('Liverpool',-2.98,53.41,'e'),('Sheffield',-1.47,53.38,'s'),('Newcastle',-1.61,54.98,'s'),('Glasgow',-4.25,55.86,'e'),
      ('Edinburgh',-3.19,55.95,'s'),('Bristol',-2.59,51.45,'e'),('Cardiff',-3.18,51.48,'e'),('Belfast',-5.93,54.60,'s'),
      ('Southampton',-1.40,50.90,'e'),('Nottingham',-1.15,52.95,'s'),('Aberdeen',-2.10,57.15,'s'),('Inverness',-4.22,57.48,'s'),
      ('Plymouth',-4.14,50.37,'e'),('Exeter',-3.53,50.72,'s'),('Norwich',1.30,52.63,'s'),('Cambridge',0.12,52.20,'s'),
      ('Hull',-0.33,53.74,'s'),('Dover',1.31,51.13,'s'),('Carlisle',-2.93,54.89,'e'),('Swansea',-3.94,51.62,'e'),
      ('Derry',-7.31,55.00,'e'),('Perth',-3.43,56.40,'e'),('Dundee',-2.97,56.46,'s')]
T2 = [('Leicester',-1.13,52.64,'s'),('Coventry',-1.51,52.41,'s'),('Stoke',-2.18,53.00,'e'),('Wolverhampton',-2.13,52.59,'e'),
      ('Derby',-1.48,52.92,'e'),('Preston',-2.70,53.76,'e'),('Blackpool',-3.05,53.82,'e'),('Bolton',-2.43,53.58,'e'),
      ('Bradford',-1.75,53.79,'e'),('Huddersfield',-1.78,53.65,'e'),('Wakefield',-1.50,53.68,'s'),('York',-1.08,53.96,'s'),
      ('Doncaster',-1.13,53.52,'s'),('Warrington',-2.59,53.39,'e'),('Chester',-2.89,53.19,'e'),('Reading',-0.97,51.45,'s'),
      ('Oxford',-1.26,51.75,'e'),('Luton',-0.42,51.88,'s'),('Milton Keynes',-0.76,52.04,'e'),('Northampton',-0.90,52.24,'s'),
      ('Brighton',-0.14,50.82,'s'),('Portsmouth',-1.09,50.80,'s'),('Maidstone',0.52,51.27,'s'),('Canterbury',1.08,51.28,'s'),
      ('Ashford',0.87,51.15,'e'),('Chelmsford',0.47,51.73,'s'),('Colchester',0.90,51.89,'s'),('Gatwick',-0.18,51.15,'e'),
      ('Heathrow',-0.45,51.47,'e'),('Basingstoke',-1.09,51.27,'e'),('Stirling',-3.94,56.12,'e'),('Livingston',-3.52,55.90,'s'),
      ('Kilmarnock',-4.50,55.61,'e'),('Falkirk',-3.78,56.00,'s'),('Hamilton',-4.04,55.78,'s'),('Newport',-3.00,51.58,'s'),
      ('Gloucester',-2.24,51.86,'s'),('Swindon',-1.78,51.56,'s'),('Merthyr Tydfil',-3.38,51.75,'s'),('Bath',-2.36,51.38,'s'),
      ('Lisburn',-6.04,54.51,'e'),('Newry',-6.34,54.18,'e'),('Antrim',-6.22,54.72,'e'),('Ballymena',-6.28,54.86,'e'),
      ('Dungannon',-6.77,54.50,'e'),('Middlesbrough',-1.23,54.57,'s'),('Durham',-1.57,54.78,'s')]
S1 = [('M1',-1.05,52.30),('M6',-2.70,54.20),('M6',-2.15,52.88),('M5',-2.40,51.70),('M4',-1.55,51.49),('M62',-1.85,53.67),
      ('M25',0.33,51.55),('A1(M)',-1.45,54.20),('M74',-3.40,55.25),('A9',-3.80,57.00),('M40',-1.25,51.95),('M11',0.15,51.95),
      ('M20',0.70,51.21),('M3',-1.10,51.18),('A14',-0.50,52.38),('A55',-3.60,53.30),('A30',-4.40,50.55),('A1',-2.25,55.90),
      ('M8',-3.75,55.89),('M1',-6.45,54.50),('A90',-2.55,56.80),('A82',-4.80,56.65),('A96',-3.00,57.55)]
S2 = [('M60',-2.38,53.45),('M42',-1.70,52.55),('M56',-2.65,53.33),('M61',-2.52,53.65),('M65',-2.35,53.78),('M27',-1.25,50.88),
      ('M23',-0.16,51.00),('M2',0.75,51.34),('A12',0.70,51.82),('M54',-2.40,52.68),('M50',-2.45,51.97),('M18',-1.20,53.47),
      ('M180',-0.40,53.58),('A64',-0.75,54.10),('M9',-3.60,56.00),('M90',-3.42,56.28),('M80',-4.05,55.98),('M77',-4.42,55.72),
      ('M2',-6.12,54.68),('A6',-6.75,54.90),('A470',-3.40,52.00),('M69',-1.33,52.52),('A303',-2.20,51.10),('A34',-1.30,51.55),
      ('M53',-3.00,53.30),('M55',-2.88,53.80)]

def labels(L):
    out = []
    for n, lon, lat, a in L:
        x, y = P(lon, lat)
        anc = 'start' if a == 's' else 'end'
        dx = '0.6em' if a == 's' else '-0.6em'
        out.append('<text x="%s" y="%s" dx="%s" dy="0.35em" text-anchor="%s">%s</text>' % (f(x), f(y), dx, anc, n))
    return ''.join(out)

def dotsfor(L):
    return ''.join('<circle cx="%s" cy="%s" r="{{rc}}"/>' % tuple(f(v) for v in P(lon, lat)) for _, lon, lat, _ in L)

def shields(L):
    out = []
    for n, lo, la in L:
        s = snap(n, lo, la)
        if s:
            out.append('<text x="%s" y="%s" dy="0.35em" text-anchor="middle">%s</text>' % (f(s[0]), f(s[1]), n))
    return ''.join(out)

halo = 'stroke="#03060A" stroke-width="{{hw}}" stroke-linejoin="round" style="paint-order: stroke"'
lab = ('<g fill="#E6EDF3" fill-opacity=".9">' + dotsfor(T1) + '</g>\n'
       '<g fill="#AFC0D0" style="opacity: {{o2}}; transition: opacity .6s">' + dotsfor(T2) + '</g>\n'
       '<g font-family="Barlow Condensed, sans-serif" font-size="{{fs}}" font-weight="700" fill="#F2EBDD" %s>' % halo + shields(S1) + '</g>\n'
       '<g font-family="Barlow Condensed, sans-serif" font-size="{{fs}}" font-weight="700" fill="#F2EBDD" %s style="paint-order: stroke; opacity: {{o2}}; transition: opacity .6s">' % halo.replace(' style="paint-order: stroke"', '') + shields(S2) + '</g>\n'
       '<g font-family="IBM Plex Mono, monospace" font-size="{{f1}}" font-weight="600" fill="#E2DBCD" %s style="paint-order: stroke; text-transform: uppercase; letter-spacing: .03em">' % halo.replace(' style="paint-order: stroke"', '') + labels(T1) + '</g>\n'
       '<g font-family="IBM Plex Mono, monospace" font-size="{{f2}}" fill="#B9AE9C" %s style="paint-order: stroke; text-transform: uppercase; letter-spacing: .03em; opacity: {{o2}}; transition: opacity .6s">' % halo.replace(' style="paint-order: stroke"', '') + labels(T2) + '</g>')

tpl = open(TPL).read()

# ---------- graticule + sea names ----------
grat = []
for lon in range(-14, 6, 2):
    (xa, ya), (xb, yb) = P(lon, 47.5), P(lon, 62.5)
    grat.append('M%s %sL%s %s' % (f(xa), f(ya), f(xb), f(yb)))
for lat in range(48, 63, 2):
    (xa, ya), (xb, yb) = P(-15, lat), P(6, lat)
    grat.append('M%s %sL%s %s' % (f(xa), f(ya), f(xb), f(yb)))
SEAS = [('North Sea', 2.4, 56.6), ('Atlantic Ocean', -10.4, 50.6), ('Irish Sea', -5.15, 53.75), ('English Channel', -2.6, 50.08), ('Ireland', -8.1, 53.05)]
seas = ''.join('<text x="%s" y="%s" text-anchor="middle">%s</text>' % (f(P(lo, la)[0]), f(P(lo, la)[1]), n.upper()) for n, lo, la in SEAS)
land_extra = ('<g style="opacity: {{oSea}}; transition: opacity 1.2s">'
    '<path d="%s" fill="none" stroke="#2A3C4B" stroke-width="1" stroke-dasharray="3 6" vector-effect="non-scaling-stroke"/>' % ''.join(grat) +
    '<g font-family="Big Shoulders Stencil, Barlow Condensed, sans-serif" font-weight="800" font-size="{{fSea}}" fill="#2C3D4C" style="letter-spacing: .45em">' + seas + '</g></g>\n')

html = (tpl.replace('%%LAND%%', land + land_extra).replace('%%ROADS%%', roads).replace('%%FLOW%%', roads_flow).replace('%%BUSES%%', buses)
        .replace('%%INCIDENTS%%', incs).replace('%%LABELS%%', lab).replace('%%INC_JSON%%', inc_js).replace('%%REGIONS%%', open(os.path.join(HERE, 'regions.js.txt')).read()))
os.makedirs(os.path.dirname(OUT), exist_ok=True)
open(OUT, 'w').write(html)
print('bytes', len(html), 'uk paths', len(uk_d), 'other', len(other_d), 'buses', len(dots))
