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
