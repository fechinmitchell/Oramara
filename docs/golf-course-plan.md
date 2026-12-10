<!-- oramara/docs/golf-course-plan.md -->
# Golf course hole by hole analysis: plan and progress

Goal: the admin can open a golf course lead, find or draw every hole (tees, fairway, green), analyse each surface
from the aerial photo and print a course report, the way the pitch selector works for GAA and soccer clubs.
Hosting stays at zero: OpenStreetMap and Esri imagery only, no paid services, no AI tokens needed.

## How it works

1. Find the course. The backend reads OpenStreetMap around the club pin (the main OSM API, which is steadier than
   Overpass), takes the golf course outline and every golf=hole line, tee, fairway, green, bunker and water hazard.
2. Build the holes. Each hole line runs tee to green: the green is the one at the end of the line, tees are the ones
   at its start, fairways are the ones the line runs through. Holes with no number in OSM are numbered by walking
   from each green to the nearest next tee. Courses with no hole lines are built from the greens instead.
3. Edit. Every hole can be renumbered, given a par, removed, or have its green, tees and fairways redrawn by clicking
   points on the map. Holes can be added by hand for courses that are not mapped.
4. Analyse. Each surface is captured from Esri at the closest zoom with a real photo and measured with the same
   hue method as the pitches (turfAnalysis.js), with bunkers and water left out. One hole at a time, so the admin
   sees progress and a long course never hits a request time limit.
5. Score. Each surface gets Turf health and the share that is Healthy, Stressed, Distressed and Worn. A hole score
   weights green 50%, fairway 30%, tees 20%. The course score uses the same weights on the averages.
6. Report. A printable course report: scores, holes needing most work, a table of every hole, a card per hole with
   the green and fairway photos, rule based advice and the Oramara Seaweed Biostimulant amounts for the course.

## Checklist

- [x] Read the pitch selector, analysis route and imagery code
- [x] Confirm Connemara Golf Club is mapped in OSM (26 hole lines, 29 greens, 59 tees, 26 fairways, 70 bunkers)
- [x] Database tables: courses, course_surfaces
- [x] Backend: find course and build holes (services/golfCourse.js)
- [x] Backend: analyse a surface and score the course (services/courseAnalysis.js)
- [x] Backend: routes (routes/courses.js)
- [x] Frontend: course page with map, hole list and editing (CourseAnalysis.jsx)
- [x] Frontend: printable course report (CourseReport.jsx)
- [x] Links from Turf analysis and the golf pitch selector
- [x] Test end to end with Connemara Golf Club, screenshots of every step
- [ ] Vercel build passes, merge, check live

## Test log

10 Dec 2026, local run (Postgres 16, backend, Vite, Playwright with screenshots):

- Connemara Golf Club found in about 2 seconds: 26 holes, 29 greens, 26 fairways, 59 tees, 76 bunkers or water.
- All 26 holes measured in about 100 seconds. Course 77, greens 86, fairways 72, tees 62. Photo May 2025.
- First run scored fairways 49: a green inside a fairway outline set the bar too high and links fairways are more
  mixed than a pitch. Fixed by leaving greens, tees and spare greens out of fairways and widening the fairway steps.
- Renumbering hole 7 to 8 swaps the two holes and their results follow them after saving (checked in the database).
- Drawing a tee by clicking four points, analysing just that hole, adding hole 27 by hand and removing it all work,
  and a reload brings back every hole and result. No browser errors.
- Other courses: Galway (15 holes), Westport (19), Lahinch Castle Course (built from greens, 19), Oughterard
  (greens only, 9). Courses with few hole lines fall back to building holes from the greens.

## Later

- Share a course report in the club portal, as pitches can be.
- Monthly Sentinel 2 trend for the fairways (greens are too small for 10 m pixels).

## Round 2: pick holes and bunkers (10 Dec 2026)

- Pick any holes: tick holes on the list or use the quick picks (All, 1 to 9, 10 to 18, 1 to 18, 19 onwards). "Analyse N ticked holes" measures just those.
- The course report can cover a set of holes: `/admin/course-report/:id?holes=1-9` (also "1,3,5" or "1-9,12"). Scores, tiles and tips are worked out for those holes only.
- Bunkers come from OpenStreetMap golf=bunker and go to the nearest hole within 45 m (up to 20 a hole). Admins can add one with "+ Bunker".
- Bunker score is the share of clean sand, against grass or weeds creeping in and wet or dark sand. It is kept apart from the turf health score. OSM outlines sit a few metres off the photo, so each outline is slid up to 5 m to the brightest sand before measuring.
- Test, Connemara holes 1 to 9: overall 75, greens 86, fairways 64, tees 64, 12 bunkers at 93.

## Round 3: hole numbers (10 Dec 2026)

- No free API covers Irish hole layouts: OpenGolfAPI is US only, Stracka, iGolf and GolfAPI are paid. OpenStreetMap is the free layout source, and the club's own scorecard (on most club websites) settles the numbers.
- Numbers on the map (golf=hole ref) are kept when each is used once. The rest are put in playing order by a beam search over the walk from each green to the next tee, with each nine starting and ending near the clubhouse (golf=clubhouse or a building named club house).
- Course outlines that a road splits in two are read as every ring of the relation, so holes on the far side are no longer dropped (Bearna went from 14 to 18 holes, Galway Golf Club from 15 to 18).
- Hole numbers panel on the course page: paste one row of scorecard lengths (yards or metres) and the pars. Each hole is matched by length, par and walk. Holes on the card but not on the map are listed as missing, lines not on the card as extra. Number by clicking lets the admin click holes in playing order.
- Tests: Connemara 27 hole card matched 25 holes, found holes 19 and 21 (Course C9 1 and 3) missing on the map and one old line extra. Athenry card matched 17 lines with hole 4 missing. Galway Bay, Bearna and Galway Golf Club numbered from the map.

## Round 4: bunkers from the photo (10 Dec 2026)

- No free bunker data beyond OpenStreetMap was found (OpenGolfAPI US only, the Danish golf orthophoto set is training data, not Irish courses). The free Esri photo is used instead.
- Tried first: sliding each hole to fit its bunkers. Greens showed no shift that holes agreed on, and many OSM bunkers are simply smaller than the sand or since moved, so that was dropped.
- Now: bunker sand is found by its weakest colour (white or tan sand is high in all three, rough is low in blue, grass low in red), judged against the photo's own median. Searched round each green (25 m) and round each map bunker (6 m). Patches must be bunker sized (3 to 700 m²), fill their box and not be long strips.
- A map bunker already on the sand is kept. One that misses the sand is redrawn from the nearest patch unless that patch is much smaller. Clear white sand by a green with no map bunker is added.
- Runs on its own after Find holes, or with the Bunkers from photo button. Connemara: 55 of 70 redrawn, 6 added, about 22 s. Galway Bay: bunkers already well drawn, 12 of 126 redrawn. Athenry: 17 of 37 redrawn.
