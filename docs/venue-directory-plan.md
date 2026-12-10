<!-- oramara/docs/venue-directory-plan.md -->
# Venue directory: plan and progress

Goal: Turf analysis in the admin can search a saved directory of every golf course, GAA club, soccer club and
rugby club in Ireland, with its location, its grounds outline, its pitches and the public details mappers have
added. Built one county at a time, starting with Galway, until all 32 are saved. Hosting stays at zero.

## Where the data comes from

OpenStreetMap only (© OpenStreetMap contributors, ODbL 1.0). The pipeline reads the daily country extracts at
download.openstreetmap.fr (Ireland, and Northern Ireland from the United Kingdom folder). These files are made
for bulk use, so no map server is asked feature by feature: Overpass failed from cloud sessions on 10 Dec and
the main OSM API and Nominatim usage policies do not allow bulk downloads. No other website is scraped.
The admin shows the OpenStreetMap credit next to every venue and links to the source so a wrong detail can be
fixed on OpenStreetMap itself.

## How it works

1. `scripts/venues/build_county.py <County>` reads the extract once (about 35 seconds) and keeps what is inside
   the county boundary: golf courses, sports clubs, sports grounds and stadiums for GAA, soccer and rugby, every
   pitch big enough to analyse (2,000 m² or more, no tennis or basketball courts), and golf hole lines and greens.
2. Features that are the same place are merged: a clubhouse pin beside its grounds, a club tagged twice, a
   stadium inside the club's grounds. The club's own name wins; the rest are kept as other names.
3. Each venue gets its outline, its pitches, a point on the main pitch (so analysis opens in the right place)
   and details: website, phone, email, address, Irish name, Wikipedia, floodlights, capacity, and for golf the
   number of holes and greens mapped (this tells you if hole by hole analysis can start from the map).
4. The result is saved as `backend/src/data/venues/<county>.json` in the repo. On every start the backend loads
   any county file that is new or changed into Postgres (tables `venues`, `venue_pitches`, `venue_imports`).
   Because the files live in the repo, moving off the Render database before 26 Dec 2026 loses nothing: the
   new database fills itself on the first start.
5. Admin, Turf analysis is one list of every place: the directory, your own clubs from Leads and every saved
   analysis are joined, so each club is one row with its lead status and latest Turf health score. Clubs added
   by hand are matched to their directory entry by name or by a pin within 150 m. Views: Everything, Analysed,
   My clubs and Not analysed yet. Search by name, other name or town (fadas optional), filter by type and county.
   Click a row or a map dot to see its grounds, pitches and every saved analysis with Open and Report. Analyse
   makes the club a lead (or uses the one already there) and goes straight to the pitch analysis, or the course
   page for golf. Old links to the Saved analyses tab open the Analysed view.
6. Auto on the analysis page and the FieldFalcon free reports now look in the saved pitches first, so a pitch
   is found instantly even when the public map servers are down. Golf still asks the map for its greens.
7. Lead finder answers saved counties from the directory too.

## Adding the next county

    pip install -r scripts/venues/requirements.txt
    python3 scripts/venues/build_county.py Mayo
    git add backend/src/data/venues/mayo.json

Then open a pull request. Once merged and the backend restarts, the county is in the directory. To load into a
local database without a restart: `cd backend && npm run load-venues`. Running a county again later refreshes it
with the latest map data (venues removed from the map are removed from the directory).

## Checklist

- [x] Find an open source that works from a cloud session (country extracts, md5 checked)
- [x] Pipeline script with merging, pitches and golf holes
- [x] Database tables and loading on start
- [x] API: search, venue details, make a lead
- [x] Directory tab in Turf analysis with map and venue card
- [x] One list: directory, clubs and saved analyses joined in Turf analysis (Fechín, 10 Dec)
- [x] Auto, free reports and Lead finder use the saved outlines first
- [x] County Galway saved
- [x] Pipeline tried on Mayo and Antrim (Northern Ireland boundaries work)
- [ ] The other 31 counties, one at a time
- [ ] Vercel build passes, merge, check live

## Counties

| County | Golf | GAA | Soccer | Rugby | Pitches | Map data |
| --- | --- | --- | --- | --- | --- | --- |
| Galway | 23 | 64 | 24 | 9 | 386 | 9 Dec 2026 |

## Test log

10 Dec 2026, local run (Postgres 16, backend, Vite, Playwright):

- Galway built in 35 seconds, 159 KB. Loaded into Postgres in under a second; a second start skips it.
- Searching "pairc" finds the Irish named grounds typed without a fada. "Tuam Stars" shows the grounds and all
  five pitches on the map. Connemara Golf Club shows 26 hole lines and 29 greens, matching the golf thread.
- Analyse on Tuam Stars GAA made the lead and opened the analysis page; Auto drew the main pitch and grounds from
  the directory with the public map servers down. Analyse again reuses the same lead.
- Lead finder for Galway golf answered 23 courses from the directory with no map server call.

## Known gaps

- The directory only knows what is on OpenStreetMap. Galway has more GAA clubs than the 64 mapped; a club that
  is missing can still be added by hand in Leads, and adding it on openstreetmap.org brings it in on the next run.
- Two grounds with the same name far apart (Claregalway GAA, Turloughmore GAA) stay as two venues on purpose:
  they are separate sites to analyse.
- Belfast is counted in Antrim and Derry city in Derry, as the map has no county line through them.
