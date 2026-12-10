# oramara/scripts/venues/build_county.py
"""
Builds the venue directory for one county from OpenStreetMap: golf courses, GAA clubs, soccer clubs and
rugby clubs, with their outline, their pitches and the public details mappers have added (website, phone,
address, holes and so on). Writes backend/src/data/venues/<county>.json. The backend loads that file into
Postgres on its next start, so the directory survives a move to another database.

Data: OpenStreetMap contributors, ODbL. The whole country is read from the daily extracts at
download.openstreetmap.fr (a bulk download meant for this), so no map server is queried feature by feature.

Usage (from the repo root):
    pip install -r scripts/venues/requirements.txt
    python3 scripts/venues/build_county.py Galway
    python3 scripts/venues/build_county.py Mayo --cache /tmp/osmdata

The extract is downloaded once into the cache folder and reused for a week.
"""
import argparse
import datetime as dt
import json
import math
import os
import re
import sys
import time
import urllib.request

import osmium
from osmium.filter import KeyFilter
from shapely import wkb
from shapely.geometry import Point, Polygon, MultiPolygon
from shapely.ops import unary_union
from shapely.prepared import prep

EXTRACTS = {
    'ireland': 'https://download.openstreetmap.fr/extracts/europe/ireland.osm.pbf',
    'northern_ireland': 'https://download.openstreetmap.fr/extracts/europe/united_kingdom/northern_ireland.osm.pbf',
}

# County boundary relations in OpenStreetMap. The Republic uses admin_level 6 counties. Northern Ireland
# counties are mapped as historic boundaries, and Belfast and Derry city are separate county boroughs.
COUNTIES = {
    'Carlow': ('ireland', [285977]), 'Cavan': ('ireland', [283679]), 'Clare': ('ireland', [334885]),
    'Cork': ('ireland', [332631]), 'Donegal': ('ireland', [283732]), 'Dublin': ('ireland', [282800]),
    'Galway': ('ireland', [335444]), 'Kerry': ('ireland', [332622]), 'Kildare': ('ireland', [285833]),
    'Kilkenny': ('ireland', [285980]), 'Laois': ('ireland', [285915]), 'Leitrim': ('ireland', [284368]),
    'Limerick': ('ireland', [334898]), 'Longford': ('ireland', [335445]), 'Louth': ('ireland', [1763195]),
    'Mayo': ('ireland', [338539]), 'Meath': ('ireland', [282818]), 'Monaghan': ('ireland', [283647]),
    'Offaly': ('ireland', [335442]), 'Roscommon': ('ireland', [335443]), 'Sligo': ('ireland', [335330]),
    'Tipperary': ('ireland', [334372]), 'Waterford': ('ireland', [283426]), 'Westmeath': ('ireland', [335446]),
    'Wexford': ('ireland', [285981]), 'Wicklow': ('ireland', [282760]),
    'Antrim': ('northern_ireland', [1119534, 14353071]), 'Armagh': ('northern_ireland', [1119535]),
    'Derry': ('northern_ireland', [1959598, 16303099]), 'Down': ('northern_ireland', [1119533]),
    'Fermanagh': ('northern_ireland', [1118085]), 'Tyrone': ('northern_ireland', [1117773]),
}

TYPES = ('golf', 'gaa', 'soccer', 'rugby')
VENUE_LEISURE = {'golf_course', 'sports_centre', 'stadium', 'recreation_ground', 'pitch', 'sports_hall'}
OUTLINE_PRIORITY = {'golf_course': 0, 'sports_centre': 1, 'recreation_ground': 1, 'stadium': 1, 'pitch': 3}
SMALL_SPORTS = re.compile(r'tennis|basketball|netball|padel|volleyball|handball|skate|athletics|running|'
                          r'equestrian|shooting|boules|bowls|multi|badminton|squash|table_tennis|cricket_nets')
MIN_PITCH_M2 = 2000
MIN_GROUNDS_M2 = 2000
PIN_RADIUS_M = 300

SPORT_RE = {
    'gaa': re.compile(r'gaelic|hurling|camogie|rounders'),
    'rugby': re.compile(r'rugby'),
    'soccer': re.compile(r'soccer'),
    'golf': re.compile(r'golf'),
}
NAME_RE = {
    'gaa': re.compile(r'\b(gaa|g\.a\.a\.?|clg|c\.l\.g\.?|cumann|gaelic|hurling|camogie|gaels?|lúthchleas|luthchleas)\b', re.I),
    'rugby': re.compile(r'\b(rfc|r\.f\.c\.?|rugby)\b', re.I),
    'soccer': re.compile(r'\b(a\.?f\.?c|f\.?c|soccer|association football)\b', re.I),
    'golf': re.compile(r'\b(golf|pitch (and|&) putt)\b', re.I),
}
STOP_WORDS = set('''gaa clg club cumann fc afc rfc golf gc links course pitch pitches grounds ground park
football soccer rugby hurling camogie gaelic gaels ladies sports sportsground sport field fields
centre center stadium the and of na an st saint lúthchleas luthchleas united rovers celtic athletic
town city resort country hotel putt'''.split())

INFO_TAGS = {
    'name:ga': 'name_ga', 'alt_name': 'alt_name', 'official_name': 'official_name',
    'website': 'website', 'contact:website': 'website', 'url': 'website',
    'phone': 'phone', 'contact:phone': 'phone', 'email': 'email', 'contact:email': 'email',
    'contact:facebook': 'facebook', 'facebook': 'facebook', 'contact:instagram': 'instagram',
    'contact:twitter': 'twitter', 'opening_hours': 'opening_hours', 'operator': 'operator',
    'description': 'description', 'wikidata': 'wikidata', 'wikipedia': 'wikipedia',
    'golf:par': 'par', 'par': 'par', 'holes': 'holes_tagged', 'golf:course': 'course_kind',
    'capacity': 'capacity', 'lit': 'floodlit', 'surface': 'surface', 'start_date': 'founded',
}


def log(*a):
    print(*a, file=sys.stderr, flush=True)


def fetch_extract(name, cache):
    os.makedirs(cache, exist_ok=True)
    path = os.path.join(cache, f'{name}.osm.pbf')
    if os.path.exists(path) and time.time() - os.path.getmtime(path) < 7 * 86400:
        return path
    log(f'Downloading {EXTRACTS[name]} ...')
    req = urllib.request.Request(EXTRACTS[name], headers={'User-Agent': 'OramaraVenueDirectory/1.0'})
    tmp = path + '.part'
    with urllib.request.urlopen(req, timeout=1800) as res, open(tmp, 'wb') as out:
        while True:
            chunk = res.read(1 << 20)
            if not chunk:
                break
            out.write(chunk)
    os.replace(tmp, path)
    return path


def data_date(path):
    try:
        header = osmium.io.Reader(path, osmium.osm.osm_entity_bits.NOTHING).header()
        stamp = header.get('osmosis_replication_timestamp')
        if stamp:
            return stamp[:10]
    except Exception:
        pass
    return dt.datetime.utcfromtimestamp(os.path.getmtime(path)).strftime('%Y-%m-%d')


# ---------- Geometry helpers ----------

def metres(a, b):
    """Distance in metres between (lat, lon) points."""
    k = math.cos(math.radians(a[0]))
    return math.hypot((a[0] - b[0]) * 111320, (a[1] - b[1]) * 111320 * k)


def area_m2(geom):
    if geom is None or geom.is_empty:
        return 0
    lat = geom.representative_point().y
    k = math.cos(math.radians(lat))
    return geom.area * 111320 * 111320 * k


def rings(geom, tolerance=0.00002):
    """Outer rings of a (multi)polygon as [[lat, lon], ...], biggest first, slivers dropped."""
    polys = list(geom.geoms) if isinstance(geom, MultiPolygon) else [geom]
    polys = sorted(polys, key=lambda p: p.area, reverse=True)
    biggest = polys[0].area if polys else 0
    out = []
    for p in polys:
        if p.area < biggest * 0.03:
            continue
        s = p.simplify(tolerance, preserve_topology=True)
        if s.is_empty:
            continue
        if isinstance(s, MultiPolygon):
            s = max(s.geoms, key=lambda g: g.area)
        out.append([[round(y, 6), round(x, 6)] for x, y in list(s.exterior.coords)[:-1]])
    return out


# ---------- Read OpenStreetMap ----------

def read_extract(path, boundary_ids):
    """One pass over the extract: county boundary, venue features, pitches and golf holes and greens."""
    boundary_parts = []
    features = []   # named venue candidates
    pitches = []    # every pitch big enough to analyse
    holes = []      # golf=hole lines, as midpoints
    greens = []     # golf=green areas, as points
    wkbf = osmium.geom.WKBFactory()
    boundary_ids = set(boundary_ids)

    fp = (osmium.FileProcessor(path)
          .with_locations()
          .with_areas(KeyFilter('leisure', 'boundary', 'golf'))
          .with_filter(KeyFilter('leisure', 'club', 'golf', 'boundary', 'sport')))

    for o in fp:
        tags = {t.k: t.v for t in o.tags}
        try:
            if o.is_area():
                osm_id = f"{'way' if o.from_way() else 'relation'}/{o.orig_id()}"
                if not o.from_way() and o.orig_id() in boundary_ids:
                    boundary_parts.append(wkb.loads(wkbf.create_multipolygon(o), hex=True))
                    continue
                if tags.get('boundary'):
                    continue
                if tags.get('golf') == 'green':
                    greens.append(wkb.loads(wkbf.create_multipolygon(o), hex=True).representative_point())
                    continue
                geom = None
                if tags.get('leisure') == 'pitch' and not SMALL_SPORTS.search(tags.get('sport', '')):
                    geom = wkb.loads(wkbf.create_multipolygon(o), hex=True)
                    if area_m2(geom) >= MIN_PITCH_M2:
                        pitches.append({'osm_id': osm_id, 'tags': tags, 'geom': geom})
                if is_candidate(tags):
                    geom = geom or wkb.loads(wkbf.create_multipolygon(o), hex=True)
                    point = geom.representative_point()
                    # A clubhouse building is a pin, not the outline of the grounds
                    if area_m2(geom) < MIN_GROUNDS_M2:
                        geom = None
                    features.append({'osm_id': osm_id, 'tags': tags, 'geom': geom, 'point': point})
            elif o.is_node():
                if is_candidate(tags):
                    pt = Point(o.location.lon, o.location.lat)
                    features.append({'osm_id': f'node/{o.id}', 'tags': tags, 'geom': None, 'point': pt})
            elif o.is_way():
                if tags.get('golf') == 'hole' and len(o.nodes) >= 2:
                    line = wkb.loads(wkbf.create_linestring(o), hex=True)
                    holes.append({'point': line.interpolate(0.5, normalized=True), 'ref': tags.get('ref')})
        except Exception:
            # Broken geometry or missing node locations in the extract: skip that feature
            continue

    if not boundary_parts:
        raise SystemExit('County boundary not found in the extract')
    return unary_union(boundary_parts), features, pitches, holes, greens


def is_candidate(tags):
    if not tags.get('name'):
        return False
    if tags.get('leisure') not in VENUE_LEISURE and tags.get('club') != 'sport':
        return False
    return classify(tags) is not None


def classify(tags):
    leisure = tags.get('leisure')
    sport = tags.get('sport', '')
    name = tags.get('name', '')
    if leisure == 'golf_course':
        return 'golf'
    # Handball alleys, tennis clubs and the like are not turf venues
    if sport and all(SMALL_SPORTS.search(s) for s in sport.split(';')):
        return None
    if tags.get('gaelic_games:handball') == 'yes' and not any(
            tags.get(f'gaelic_games:{g}') == 'yes' for g in ('football', 'hurling', 'camogie')):
        return None
    for t in ('gaa', 'rugby', 'soccer', 'golf'):
        if SPORT_RE[t].search(sport):
            return t
    # Football alone is used for both codes in Ireland: the name decides
    for t in ('gaa', 'rugby', 'soccer', 'golf'):
        if NAME_RE[t].search(name):
            if t == 'golf' and leisure not in ('golf_course', None) and tags.get('club') != 'sport':
                continue
            return t
    return None


# ---------- Group features into venues ----------

def name_key(name):
    words = re.findall(r"[a-záéíóú0-9']+", name.lower().replace('’', "'"))
    return {w.strip("'") for w in words if len(w) > 2 and w not in STOP_WORDS}


def same_venue(a, b, kind):
    pa, pb = (a['point'].y, a['point'].x), (b['point'].y, b['point'].x)
    d = metres(pa, pb)
    if a['geom'] is not None and a['geom'].buffer(0.0003).contains(b['point']):
        return True
    if b['geom'] is not None and b['geom'].buffer(0.0003).contains(a['point']):
        return True
    ka, kb = name_key(a['tags']['name']), name_key(b['tags']['name'])
    limit = 1500 if kind == 'golf' else 600
    if d < limit and ka and kb and (ka & kb):
        return True
    if d < 120 and (not ka or not kb):
        return True
    # A clubhouse pin right beside the grounds of the same code belongs to them
    if d < 250 and (a['geom'] is None or b['geom'] is None):
        return True
    return False


def group(items, kind):
    parent = list(range(len(items)))

    def find(i):
        while parent[i] != i:
            parent[i] = parent[parent[i]]
            i = parent[i]
        return i

    for i in range(len(items)):
        for j in range(i + 1, len(items)):
            if find(i) != find(j) and same_venue(items[i], items[j], kind):
                parent[find(i)] = find(j)
    groups = {}
    for i, it in enumerate(items):
        groups.setdefault(find(i), []).append(it)
    return list(groups.values())


def build_venue(members, kind, county_pitches, holes, greens, used_pitches):
    shaped = [m for m in members if m['geom'] is not None]
    shaped.sort(key=lambda m: (OUTLINE_PRIORITY.get(m['tags'].get('leisure'), 2), -area_m2(m['geom'])))
    primary = shaped[0] if shaped else None

    # The club's own name beats the name of a pitch or a sports ground
    named = sorted(members, key=lambda m: (m['tags'].get('club') != 'sport',
                                           m['tags'].get('leisure') == 'pitch', len(m['tags']['name'])))
    name = named[0]['tags']['name']

    outline_geom = None
    if primary:
        if kind == 'golf':
            parts = [m['geom'] for m in shaped if m['tags'].get('leisure') == 'golf_course']
            outline_geom = unary_union(parts) if parts else primary['geom']
        else:
            outline_geom = primary['geom']

    info = {}
    for m in named:
        for k, key in INFO_TAGS.items():
            v = m['tags'].get(k)
            if v and key not in info:
                info[key] = v
    address = address_of(named)
    if address:
        info['address'] = address
    postcode = next((m['tags'].get('addr:postcode') for m in named if m['tags'].get('addr:postcode')), None)
    if postcode:
        info['postcode'] = postcode
    names = sorted({m['tags']['name'] for m in members} - {name})
    if names:
        info['other_names'] = names
    if kind == 'golf' and re.search(r'pitch (and|&) putt', ' '.join([name] + names), re.I):
        info['course_kind'] = 'pitch_and_putt'

    # Pitches inside the grounds, or close to a club pin with no outline
    centre = primary['point'] if primary else named[0]['point']
    near = []
    zone = prep(outline_geom.buffer(0.0002)) if outline_geom is not None else None
    for p in county_pitches:
        if p['osm_id'] in used_pitches:
            continue
        c = p['centre']
        if zone is not None:
            ok = zone.contains(c)
        else:
            ok = metres((c.y, c.x), (centre.y, centre.x)) < PIN_RADIUS_M and pitch_fits(p, kind)
        if ok and kind != 'golf':
            near.append(p)
    for p in near:
        used_pitches.add(p['osm_id'])
    near.sort(key=lambda p: -p['area'])

    # Where to point the analysis: the main pitch, else a point inside the outline, else the pin
    if near:
        spot = near[0]['centre']
    elif outline_geom is not None:
        spot = outline_geom.representative_point()
    else:
        spot = centre

    if kind == 'golf' and outline_geom is not None:
        zone_g = prep(outline_geom.buffer(0.0003))
        hole_lines = [h for h in holes if zone_g.contains(h['point'])]
        info['holes_mapped'] = len(hole_lines)
        info['greens_mapped'] = sum(1 for g in greens if zone_g.contains(g))

    return {
        'osm_id': (primary or named[0])['osm_id'],
        'osm_ids': sorted({m['osm_id'] for m in members}),
        'type': kind,
        'name': name,
        'lat': round(spot.y, 6),
        'lon': round(spot.x, 6),
        'outline': rings(outline_geom) if outline_geom is not None else None,
        'area_m2': round(area_m2(outline_geom)) if outline_geom is not None else None,
        'pitches': [p['osm_id'] for p in near],
        'info': info,
    }


def pitch_fits(p, kind):
    sport = p['tags'].get('sport', '')
    return not sport or bool(SPORT_RE.get(kind, re.compile('$^')).search(sport)) or sport == 'football'


def address_of(members):
    for m in members:
        t = m['tags']
        parts = [t.get('addr:housename'), ' '.join(filter(None, [t.get('addr:housenumber'), t.get('addr:street')])),
                 t.get('addr:village') or t.get('addr:suburb'), t.get('addr:town') or t.get('addr:city')]
        parts = [p for p in parts if p]
        if parts:
            return ', '.join(parts)
    return None


# ---------- Main ----------

def main():
    ap = argparse.ArgumentParser(description='Build the venue directory for one county')
    ap.add_argument('county', help='County name, for example Galway')
    ap.add_argument('--cache', default=os.environ.get('OSM_CACHE', '/tmp/osmdata'), help='Folder for the extract')
    ap.add_argument('--out', default=os.path.join(os.path.dirname(__file__), '..', '..', 'backend', 'src', 'data', 'venues'))
    args = ap.parse_args()

    county = next((c for c in COUNTIES if c.lower() == args.county.strip().lower()), None)
    if not county:
        raise SystemExit(f'Unknown county {args.county}. Use one of: {", ".join(sorted(COUNTIES))}')
    extract, boundary_ids = COUNTIES[county]
    path = fetch_extract(extract, args.cache)
    started = time.time()
    log(f'Reading {path} for County {county} ...')
    boundary, features, pitches, holes, greens = read_extract(path, boundary_ids)
    inside = prep(boundary)

    features = [f for f in features if inside.contains(f['point'])]
    county_pitches = []
    for p in pitches:
        c = p['geom'].representative_point()
        if inside.contains(c):
            p['centre'] = c
            p['area'] = area_m2(p['geom'])
            county_pitches.append(p)
    holes = [h for h in holes if inside.contains(h['point'])]
    greens = [g for g in greens if inside.contains(g)]

    venues = []
    used_pitches = set()
    for kind in TYPES:
        items = [f for f in features if classify(f['tags']) == kind]
        # Bigger outlines first, so the grounds claim their pitches before a nearby pin does
        groups = sorted(group(items, kind), key=lambda g: -max((area_m2(m['geom']) for m in g if m['geom'] is not None), default=0))
        for members in groups:
            venue = build_venue(members, kind, county_pitches, holes, greens, used_pitches)
            # A small named court or cage with no grounds and no pitch near it is not a venue
            if not venue['outline'] and not venue['pitches'] and all(m['tags'].get('leisure') == 'pitch' for m in members):
                continue
            venues.append(venue)

    venues.sort(key=lambda v: (v['type'], v['name'].lower()))
    pitch_rows = []
    for p in county_pitches:
        t = p['tags']
        pitch_rows.append({
            'osm_id': p['osm_id'],
            'sport': t.get('sport'),
            'name': t.get('name') or t.get('ref'),
            'surface': t.get('surface'),
            'area_m2': round(p['area']),
            'lat': round(p['centre'].y, 6),
            'lon': round(p['centre'].x, 6),
            'coords': rings(p['geom'], tolerance=0.000005)[0],
        })
    pitch_rows.sort(key=lambda p: p['osm_id'])

    out = {
        'county': county,
        'built_at': dt.datetime.now(dt.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'),
        'osm_date': data_date(path),
        'source': 'OpenStreetMap contributors, ODbL 1.0 (openstreetmap.org/copyright), via download.openstreetmap.fr',
        'counts': {t: sum(1 for v in venues if v['type'] == t) for t in TYPES} | {'pitches': len(pitch_rows)},
        'venues': venues,
        'pitches': pitch_rows,
    }
    os.makedirs(args.out, exist_ok=True)
    target = os.path.join(args.out, f'{county.lower()}.json')
    with open(target, 'w', encoding='utf-8') as fh:
        json.dump(out, fh, ensure_ascii=False, separators=(',', ':'))
        fh.write('\n')
    log(f'County {county}: {out["counts"]} in {time.time() - started:.0f} s')
    log(f'Wrote {os.path.normpath(target)} ({os.path.getsize(target) // 1024} KB)')


if __name__ == '__main__':
    main()
