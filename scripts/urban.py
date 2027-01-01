"""Completa el volumen urbano y prepara los rótulos de calle.

    node scripts/urban-dump.mjs cache/urban
    python scripts/urban.py cache/urban public/data

urban-*.json  b: edificios que faltaban en la base. «c» proceden del Catastro de
              Álava (atlas cab22). «e» son manzanas estimadas: se levantan solo
              junto a portales de OSM que carecen de edificio en la base.
              u: suelo urbano, la envolvente de las zonas edificadas.
names-*.json  calles con nombre: [nombre, nombre en la otra lengua, rango, trazos].
Las coordenadas son metros enteros, con incrementos dentro de cada trazo.
"""
import json, math, sys
from collections import defaultdict
from statistics import median
from shapely.geometry import LineString, MultiPoint, Point, Polygon
from shapely.ops import polygonize, unary_union
from shapely.strtree import STRtree

src, out = sys.argv[1:3]
MODELLED = [(577, 74, 24), (-750, -1030, 1)]  # Artium y el porche de la estación tienen modelo propio
FLOOR, GROUND = 3.07, .83          # la misma conversión de plantas que usa la cabina
ring = lambda a: [(a[i], a[i+1]) for i in range(1, len(a), 2)]
parts = lambda g: [p for p in getattr(g, 'geoms', [g]) if p.geom_type == 'Polygon' and not p.is_empty]
road_width = lambda w: 3 if w == -2 else -w if w < 0 else w+3 if w >= 6 else w+1


def pack(points):
    """Enteros, sin puntos repetidos, en incrementos."""
    pts = []
    for x, z in points:
        p = (round(x), round(z))
        if not pts or pts[-1] != p: pts.append(p)
    row = []
    for i, (x, z) in enumerate(pts):
        row += [x, z] if not i else [x-pts[i-1][0], z-pts[i-1][1]]
    return row


def solid(poly, eps=.7):
    """Anillo exterior sin patios. Los patios se abren con un corte estrecho."""
    poly = poly.simplify(eps)
    return [list(poly.exterior.coords)[:-1]] if not poly.interiors else \
        [list(p.exterior.coords)[:-1] for p in slit(poly)]


def slit(poly):
    """El formato del visor no admite huecos: divide el polígono por cada patio."""
    queue, done = [poly], []
    while queue:
        p = queue.pop()
        if not p.interiors: done.append(p); continue
        x, y = Polygon(p.interiors[0]).centroid.coords[0]
        a, b, c, d = p.bounds
        for half in (Polygon([(a-1, b-1), (x, b-1), (x, d+1), (a-1, d+1)]), Polygon([(x, b-1), (c+1, b-1), (c+1, d+1), (x, d+1)])):
            queue += [q for q in parts(p.intersection(half)) if q.area > 12]
    return done


def without_building(streets, trees, reach=9):
    rows = []
    for s in streets:
        a = s[2]
        for i in range(0, len(a), 3):
            if not a[i+2]: continue
            q = Point(a[i], a[i+1]).buffer(reach)
            if not any(t.geometries[j].intersects(q) for t in trees for j in t.query(q)): rows.append((a[i], a[i+1]))
    return rows


def buildings(d):
    base = [Polygon(ring(b)).buffer(0) for b in d['b']]
    tree, extra = STRtree(base), []
    for g in d['gaps']:
        x = z = 0; pts = []
        for i in range(1, len(g), 2):
            x += g[i]; z += g[i+1]; pts.append((x/10, z/10))
        shape = Polygon(pts).buffer(0)
        if any(shape.distance(Point(u, v)) < r for u, v, r in MODELLED): continue
        near = [base[i] for i in tree.query(shape)]
        if near: shape = shape.difference(unary_union(near))
        for p in parts(shape.buffer(-.4).buffer(.4)):
            if p.area >= 24:
                for r in solid(p): extra.append(('c', g[0]*FLOOR+GROUND, r, Polygon(r).buffer(0)))
    known = [b for b in base]+[e[3] for e in extra]
    tree = STRtree(known)
    heights = [b[0] for b in d['b']]+[e[1] for e in extra]
    doors = without_building(d['streets'], [tree])
    total = sum(1 for s in d['streets'] for i in range(0, len(s[2]), 3) if s[2][i+2])
    before = len(without_building(d['streets'], [STRtree(base)]))
    # Manzanas: recintos entre calles, sin aceras, parques, agua ni edificios.
    lines = [LineString(ring(r)) for r in d['r'] if (r[0] >= 3 or r[0] < 0) and len(r) > 4]
    blocks = [b for b in polygonize(unary_union(lines)) if b.area < 60000]
    btree = STRtree(blocks)
    roads = STRtree(lines); widths = [road_width(r[0]) for r in d['r'] if (r[0] >= 3 or r[0] < 0) and len(r) > 4]
    paths = [LineString(ring(r)) for r in d['r'] if 0 < r[0] < 3 and len(r) > 4]; ptree = STRtree(paths)
    green = [Polygon(ring(a)).buffer(0) for a in d['a'] if a[0] in (2, 3, 4, 5, 8)]; gtree = STRtree(green)
    groups = defaultdict(list)
    for x, z in doors:
        p = Point(x, z)
        for j in btree.query(p.buffer(7)):
            if blocks[j].distance(p) < 7: groups[j].append(p)
    for j, points in groups.items():
        block = blocks[j]
        cut = [lines[i].buffer(widths[i]/2+2.6) for i in roads.query(block) if lines[i].intersects(block.buffer(1))]
        cut += [known[i].buffer(.6) for i in tree.query(block)]
        cut += [green[i].buffer(1) for i in gtree.query(block)]
        cut += [paths[i].buffer(1.5) for i in ptree.query(block)]
        free = block.difference(unary_union(cut)) if cut else block
        for plot in parts(free.buffer(-3).buffer(3)):
            edge = plot.difference(plot.buffer(-13))
            want = unary_union([p.buffer(17) for p in points])
            for p in parts(edge.intersection(want).buffer(-2).buffer(2)):
                if p.area < 70: continue
                around = [heights[i] for i in tree.query(p.buffer(130)) if known[i].area > 90 and 4 < heights[i] < 45]
                h = median(around) if len(around) > 2 else 9
                for r in solid(p, 1.1): extra.append(('e', h, r, Polygon(r).buffer(0)))
    after = len(without_building(d['streets'], [STRtree(known+[e[3] for e in extra if e[0] == 'e'])]))
    print('  portales', total, 'sin edificio', before, '->', after, '| catastro', sum(e[0] == 'c' for e in extra), 'estimados', sum(e[0] == 'e' for e in extra))
    return base, extra


def urban_floor(base, extra):
    area = unary_union([b.buffer(27, 2) for b in base if b.area > 30]+[e[3].buffer(27, 2) for e in extra]).buffer(-17, 2)
    rows = []
    for p in parts(area):
        if p.area < 14000: continue
        # El visor pinta encima las zonas verdes, así que los huecos pequeños sobran.
        p = Polygon(p.exterior, [h for h in p.interiors if Polygon(h).area > 9000]).simplify(5)
        rows.append([pack(list(r.coords)[:-1]) for r in [p.exterior, *p.interiors]])
    return rows


def chains(edges, at):
    """Une los tramos de una calle en trazos continuos, sin forzar giros cerrados."""
    near = defaultdict(list)
    for i, (u, v) in enumerate(edges): near[u].append(i); near[v].append(i)
    used = set()
    def angle(u, v): return math.atan2(at(v)[1]-at(u)[1], at(v)[0]-at(u)[0])
    def grow(path):
        while True:
            u, v = path[-2:]
            best = None
            for i in near[v]:
                if i in used: continue
                w = edges[i][0] if edges[i][1] == v else edges[i][1]
                turn = abs(math.remainder(angle(v, w)-angle(u, v), math.tau))
                if turn < .8 and (best is None or turn < best[0]): best = (turn, i, w)
            if not best: return path
            used.add(best[1]); path.append(best[2])
    rows = []
    for i, (u, v) in enumerate(edges):
        if i in used: continue
        used.add(i)
        rows.append([at(n) for n in grow(grow([u, v])[::-1])])
    return rows


def joined(rows):
    """Encadena los tramos del atlas por sus extremos comunes."""
    ids, points, edges = {}, [], []
    for pts in rows:
        seq = []
        for p in pts:
            k = (round(p[0]), round(p[1]))
            if k not in ids: ids[k] = len(points); points.append(p)
            seq.append(ids[k])
        edges += [(a, b) for a, b in zip(seq, seq[1:]) if a != b]
    return chains(edges, lambda n: points[n])


def street_names(d):
    at = lambda n: (d['nodes'][2*n], d['nodes'][2*n+1])
    groups, e = defaultdict(list), d['edges']
    for i in range(0, len(e), 4):
        if e[i+3] and e[i] != e[i+1]: groups[d['names'][e[i+3]]].append((e[i], e[i+1]))
    extra = defaultdict(list)
    for name, pts in d['named']: extra[name].append(pts)
    for name in extra: groups.setdefault(name, [])
    other = {}
    for s in d['streets']:
        if s[1] and s[1] != s[0]: other.setdefault(s[0], s[1]); other.setdefault(s[1], s[0])
    lines, kinds = [], []
    for r in d['r']:
        if r[0] > 0 and len(r) > 4: lines.append(LineString(ring(r))); kinds.append(r[0])
    tree, rows = STRtree(lines), []
    for name, edges in groups.items():
        strokes, votes = [], []
        for c in chains(edges, at)+joined(extra.get(name, [])):
            line = LineString(c)
            if line.length < 26: continue
            for t in (.2, .5, .8):
                p = line.interpolate(t, normalized=True)
                hit = [kinds[j] for j in tree.query(p.buffer(7)) if lines[j].distance(p) < 7]
                if hit: votes.append(max(hit))
            # Las dos calzadas de una avenida comparten un solo rótulo.
            if any(line.hausdorff_distance(s) < 24 or line.length < s.length and s.buffer(24).contains(line) for s in strokes): continue
            strokes.append(line)
        if not strokes: continue
        strokes.sort(key=lambda s: -s.length)
        keep = []
        for s in strokes:
            if not any(k.buffer(24).contains(s) for k in keep): keep.append(s)
        rank = round(median(votes)) if votes else 1
        rows.append([name, other.get(name, ''), rank, [pack(s.simplify(1.6).coords) for s in keep]])
    rows.sort(key=lambda r: (-r[2], r[0]))
    return rows


dump = lambda path, data: open(path, 'w', encoding='utf8').write(json.dumps(data, ensure_ascii=False, separators=(',', ':')))
for c in ('vg', 'bi', 'ss'):
    print(c)
    d = json.load(open(f'{src}/{c}.json', encoding='utf8'))
    base, extra = buildings(d)
    dump(f'{out}/urban-{c}.json', {'version': 1, 'b': [[k, round(h, 1), *pack(r)] for k, h, r, _ in extra if len(pack(r)) > 5], 'u': urban_floor(base, extra)})
    names = street_names(d)
    dump(f'{out}/names-{c}.json', {'version': 1, 'streets': names})
    print('  calles', len(names), 'con segunda lengua', sum(bool(n[1]) for n in names))
