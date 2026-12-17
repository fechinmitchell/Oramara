-- oramara/backend/src/schema.sql

CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  name TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
-- Logins made before a password change stop working once it changes
ALTER TABLE users ADD COLUMN IF NOT EXISTS password_changed_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
ALTER TABLE users ADD COLUMN IF NOT EXISTS last_login TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS leads (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'other',
  county TEXT,
  address TEXT,
  lat DOUBLE PRECISION,
  lon DOUBLE PRECISION,
  contact_name TEXT,
  email TEXT,
  phone TEXT,
  website TEXT,
  status TEXT NOT NULL DEFAULT 'new',
  source TEXT NOT NULL DEFAULT 'manual',
  osm_id TEXT UNIQUE,
  notes TEXT,
  next_action TEXT,
  next_action_date DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS leads_status_idx ON leads (status);
CREATE INDEX IF NOT EXISTS leads_county_idx ON leads (county);

CREATE TABLE IF NOT EXISTS analyses (
  id SERIAL PRIMARY KEY,
  lead_id INTEGER REFERENCES leads(id) ON DELETE CASCADE,
  pitch_type TEXT NOT NULL DEFAULT 'gaa',
  label TEXT,
  image_source TEXT,
  polygon JSONB NOT NULL,
  original_jpg BYTEA NOT NULL,
  heatmap_png BYTEA NOT NULL,
  score INTEGER NOT NULL,
  healthy_pct NUMERIC NOT NULL,
  moderate_pct NUMERIC NOT NULL,
  stressed_pct NUMERIC NOT NULL,
  zones JSONB NOT NULL DEFAULT '[]',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS analyses_lead_idx ON analyses (lead_id);

-- Step 5: map based analysis and Claude written reports
ALTER TABLE analyses ADD COLUMN IF NOT EXISTS geo_polygon JSONB;
ALTER TABLE analyses ADD COLUMN IF NOT EXISTS imagery JSONB;
ALTER TABLE analyses ADD COLUMN IF NOT EXISTS ai_report JSONB;
ALTER TABLE analyses ADD COLUMN IF NOT EXISTS ai_model TEXT;
ALTER TABLE analyses ADD COLUMN IF NOT EXISTS overlay_png BYTEA;
ALTER TABLE analyses ADD COLUMN IF NOT EXISTS saved BOOLEAN NOT NULL DEFAULT false;
CREATE INDEX IF NOT EXISTS analyses_saved_idx ON analyses (saved, created_at DESC);

-- Step 5b: monthly Sentinel 2 plant vigour per analysed pitch
CREATE TABLE IF NOT EXISTS satellite_months (
  analysis_id INTEGER NOT NULL REFERENCES analyses(id) ON DELETE CASCADE,
  month TEXT NOT NULL,
  ndvi NUMERIC,
  coverage NUMERIC NOT NULL DEFAULT 0,
  image_png BYTEA,
  bounds JSONB,
  fetched_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (analysis_id, month)
);
ALTER TABLE satellite_months ADD COLUMN IF NOT EXISTS strong_pct NUMERIC;
ALTER TABLE satellite_months ADD COLUMN IF NOT EXISTS moderate_pct NUMERIC;
ALTER TABLE satellite_months ADD COLUMN IF NOT EXISTS thin_pct NUMERIC;
-- Which version of the satellite method made the reading: older ones are worked out again in the background
ALTER TABLE satellite_months ADD COLUMN IF NOT EXISTS method INTEGER NOT NULL DEFAULT 1;

-- Step 6: every outside API call, with cost and who it was for
CREATE TABLE IF NOT EXISTS api_usage (
  id BIGSERIAL PRIMARY KEY,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  provider TEXT NOT NULL,
  operation TEXT NOT NULL,
  model TEXT,
  input_tokens INTEGER NOT NULL DEFAULT 0,
  output_tokens INTEGER NOT NULL DEFAULT 0,
  units NUMERIC NOT NULL DEFAULT 0,
  unit_name TEXT,
  cost_usd NUMERIC NOT NULL DEFAULT 0,
  user_id INTEGER,
  session_id TEXT,
  lead_id INTEGER,
  analysis_id INTEGER
);
CREATE INDEX IF NOT EXISTS api_usage_created_idx ON api_usage (created_at DESC);
CREATE INDEX IF NOT EXISTS api_usage_session_idx ON api_usage (session_id);
CREATE INDEX IF NOT EXISTS api_usage_lead_idx ON api_usage (lead_id);

-- Step 7: club details that shape the care programme (busy months, renovation month, drainage, greens)
ALTER TABLE leads ADD COLUMN IF NOT EXISTS pitch_profile JSONB;

-- Step 8: goalmouths (and later other parts of a pitch) analysed on their own at closer zoom
CREATE TABLE IF NOT EXISTS analysis_parts (
  id SERIAL PRIMARY KEY,
  analysis_id INTEGER NOT NULL REFERENCES analyses(id) ON DELETE CASCADE,
  kind TEXT NOT NULL DEFAULT 'goalmouth',
  label TEXT,
  geo_polygon JSONB,
  bounds JSONB,
  area_m2 INTEGER,
  zoom INTEGER,
  score INTEGER,
  healthy_pct NUMERIC,
  moderate_pct NUMERIC,
  stressed_pct NUMERIC,
  original_jpg BYTEA,
  heatmap_png BYTEA,
  overlay_png BYTEA,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS analysis_parts_analysis_idx ON analysis_parts (analysis_id);
-- Extra pitches (training, juvenile...) analysed in the same run keep their weak zones and type
ALTER TABLE analysis_parts ADD COLUMN IF NOT EXISTS zones JSONB;
ALTER TABLE analysis_parts ADD COLUMN IF NOT EXISTS area_kind TEXT;
ALTER TABLE analysis_parts ADD COLUMN IF NOT EXISTS metres_per_pixel NUMERIC;

-- Reports saved to the club's customer portal (the portal itself comes later)
ALTER TABLE analyses ADD COLUMN IF NOT EXISTS in_portal BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE analyses ADD COLUMN IF NOT EXISTS portal_at TIMESTAMPTZ;

-- ---------- Customer portal ----------
-- People at a club who can log in to see their own reports
CREATE TABLE IF NOT EXISTS portal_users (
  id SERIAL PRIMARY KEY,
  lead_id INTEGER NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  name TEXT,
  password_hash TEXT,
  invite_token TEXT UNIQUE,
  invite_expires TIMESTAMPTZ,
  last_login TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS portal_users_lead_idx ON portal_users (lead_id);

-- What a club can see: a free trial, a paid plan, paused or ended
CREATE TABLE IF NOT EXISTS portal_access (
  lead_id INTEGER PRIMARY KEY REFERENCES leads(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'trial',
  trial_ends_at TIMESTAMPTZ,
  plan TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Jobs the club has ticked off in the care programme, with their own notes
CREATE TABLE IF NOT EXISTS portal_ticks (
  id SERIAL PRIMARY KEY,
  analysis_id INTEGER NOT NULL REFERENCES analyses(id) ON DELETE CASCADE,
  task_key TEXT NOT NULL,
  done BOOLEAN NOT NULL DEFAULT false,
  note TEXT,
  updated_by INTEGER REFERENCES portal_users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (analysis_id, task_key)
);

-- ---------- Contacts (GDPR) ----------
-- Public contact details a club or business has published itself, with where and when they were found.
-- kind: organisation (club or role address) or personal (a named person's own address: not used without consent)
-- status: found, verified, do_not_contact
CREATE TABLE IF NOT EXISTS contacts (
  id SERIAL PRIMARY KEY,
  lead_id INTEGER NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
  role TEXT,
  name TEXT,
  email TEXT,
  phone TEXT,
  website TEXT,
  contact_form TEXT,
  source_url TEXT,
  source_title TEXT,
  kind TEXT NOT NULL DEFAULT 'organisation',
  status TEXT NOT NULL DEFAULT 'found',
  notes TEXT,
  found_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS contacts_lead_idx ON contacts (lead_id);

-- Addresses that asked not to be contacted. Every invite and email checks this first.
CREATE TABLE IF NOT EXISTS suppression (
  email TEXT PRIMARY KEY,
  reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- How many months a club sees in its portal for free (1, 3, 6 or 12), and upgrade requests
ALTER TABLE analyses ADD COLUMN IF NOT EXISTS portal_months INTEGER NOT NULL DEFAULT 12;
ALTER TABLE portal_access ADD COLUMN IF NOT EXISTS upgrade_requested_at TIMESTAMPTZ;
ALTER TABLE portal_access ADD COLUMN IF NOT EXISTS upgrade_plan TEXT;

-- Report links: open the report straight from the email, no password needed. The club can make an account inside.
CREATE TABLE IF NOT EXISTS portal_links (
  id SERIAL PRIMARY KEY,
  token TEXT NOT NULL UNIQUE,
  lead_id INTEGER NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
  analysis_id INTEGER REFERENCES analyses(id) ON DELETE SET NULL,
  email TEXT,
  name TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  revoked_at TIMESTAMPTZ,
  first_opened_at TIMESTAMPTZ,
  last_opened_at TIMESTAMPTZ,
  opens INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS portal_links_lead_idx ON portal_links (lead_id);

-- What clubs do in the portal: link opens, reports and months viewed, sections read, links clicked, upgrade clicks
CREATE TABLE IF NOT EXISTS portal_events (
  id BIGSERIAL PRIMARY KEY,
  lead_id INTEGER NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
  analysis_id INTEGER,
  link_id INTEGER,
  user_id INTEGER,
  session TEXT,
  kind TEXT NOT NULL,
  detail JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS portal_events_lead_idx ON portal_events (lead_id, created_at DESC);
ALTER TABLE portal_links ADD COLUMN IF NOT EXISTS trial_days INTEGER NOT NULL DEFAULT 30;
-- ---------- Free reports from the website ----------
-- Settings the team changes in the admin, such as the daily spend cap for free reports
CREATE TABLE IF NOT EXISTS app_settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- One free report per email address. email_key is the address tidied up (lower case, no +tags,
-- no dots for Gmail) so the same inbox cannot ask twice. status: pending, running, ready, queued, needs_review, failed
CREATE TABLE IF NOT EXISTS free_reports (
  id SERIAL PRIMARY KEY,
  token TEXT NOT NULL UNIQUE,
  email TEXT NOT NULL,
  email_key TEXT NOT NULL UNIQUE,
  contact_name TEXT,
  club_name TEXT NOT NULL,
  club_key TEXT NOT NULL,
  county TEXT,
  pitch_type TEXT NOT NULL DEFAULT 'gaa',
  ip TEXT,
  base_url TEXT,
  lead_id INTEGER REFERENCES leads(id) ON DELETE SET NULL,
  analysis_id INTEGER REFERENCES analyses(id) ON DELETE SET NULL,
  link_url TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  error TEXT,
  attempts INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  started_at TIMESTAMPTZ,
  finished_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS free_reports_club_idx ON free_reports (club_key);
CREATE INDEX IF NOT EXISTS free_reports_status_idx ON free_reports (status, created_at);

-- Clubs that asked for a free report show in the Customer portal even before their report is made
INSERT INTO portal_access (lead_id, status)
  SELECT DISTINCT lead_id, 'trial' FROM free_reports WHERE lead_id IS NOT NULL
  ON CONFLICT (lead_id) DO NOTHING;

-- FieldFalcon accounts add their own pitch: the free map request is tied to the person who asked
ALTER TABLE free_reports ADD COLUMN IF NOT EXISTS portal_user_id INTEGER REFERENCES portal_users(id) ON DELETE SET NULL;

-- Rain and temperature by area (about 10 km) and month, from NASA POWER, shared by every club in that area
CREATE TABLE IF NOT EXISTS weather_months (
  lat_key NUMERIC NOT NULL,
  lon_key NUMERIC NOT NULL,
  month TEXT NOT NULL,
  rain_mm NUMERIC,
  temp_c NUMERIC,
  days INTEGER NOT NULL DEFAULT 0,
  complete BOOLEAN NOT NULL DEFAULT false,
  fetched_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (lat_key, lon_key, month)
);

-- A pitch outline drawn by the club itself (four lat, lon corners), used instead of finding the pitch on the map
ALTER TABLE free_reports ADD COLUMN IF NOT EXISTS outline JSONB;
-- The rest of the ground drawn in the FieldFalcon app: goalmouths on or off, areas to leave out, the grounds, other pitches
ALTER TABLE free_reports ADD COLUMN IF NOT EXISTS layout JSONB;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS ff_layout JSONB;

-- Golf courses analysed hole by hole. holes: [{ n, par, lengthM, line, tees: [polygon], fairways: [polygon], green: polygon }]
-- hazards: bunkers and water inside the course, left out of the measurement. summary: scores worked out after analysis.
CREATE TABLE IF NOT EXISTS courses (
  id SERIAL PRIMARY KEY,
  lead_id INTEGER REFERENCES leads(id) ON DELETE CASCADE,
  label TEXT,
  outline JSONB,
  holes JSONB NOT NULL DEFAULT '[]',
  hazards JSONB NOT NULL DEFAULT '[]',
  source TEXT,
  summary JSONB,
  saved BOOLEAN NOT NULL DEFAULT false,
  analysed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS courses_lead_idx ON courses (lead_id);
-- clubhouse: [lat, lon] where the nines start and end. scorecard: { lengths, pars, unit } as the admin pasted it.
ALTER TABLE courses ADD COLUMN IF NOT EXISTS clubhouse JSONB;
ALTER TABLE courses ADD COLUMN IF NOT EXISTS scorecard JSONB;

-- One measured surface of a hole: a tee, a fairway or the green
CREATE TABLE IF NOT EXISTS course_surfaces (
  id SERIAL PRIMARY KEY,
  course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  hole INTEGER NOT NULL,
  kind TEXT NOT NULL,
  idx INTEGER NOT NULL DEFAULT 0,
  geo_polygon JSONB NOT NULL,
  bounds JSONB,
  area_m2 INTEGER,
  zoom INTEGER,
  score INTEGER,
  healthy_pct NUMERIC,
  stressed_pct NUMERIC,
  distressed_pct NUMERIC,
  worn_pct NUMERIC,
  overlay_png BYTEA,
  preview_jpg BYTEA,
  error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS course_surfaces_course_idx ON course_surfaces (course_id, hole);

-- Venue directory: golf courses, GAA, soccer and rugby clubs from OpenStreetMap, loaded one county at a time
-- from backend/src/data/venues/<county>.json (built by scripts/venues/build_county.py). outline: rings of
-- [lat, lon]. info: public details such as website, phone, address and golf holes mapped. osm_ids: every
-- OpenStreetMap object merged into the venue, so a lead made from any of them is matched.
CREATE TABLE IF NOT EXISTS venues (
  id SERIAL PRIMARY KEY,
  osm_id TEXT NOT NULL UNIQUE,
  osm_ids TEXT[] NOT NULL DEFAULT '{}',
  type TEXT NOT NULL,
  name TEXT NOT NULL,
  county TEXT NOT NULL,
  lat DOUBLE PRECISION NOT NULL,
  lon DOUBLE PRECISION NOT NULL,
  outline JSONB,
  area_m2 INTEGER,
  pitch_ids TEXT[] NOT NULL DEFAULT '{}',
  info JSONB NOT NULL DEFAULT '{}',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS venues_county_idx ON venues (county, type);
CREATE INDEX IF NOT EXISTS venues_osm_ids_idx ON venues USING GIN (osm_ids);

-- Every pitch outline big enough to analyse in a loaded county, named or not, so Auto can find a pitch
-- without asking the map servers
CREATE TABLE IF NOT EXISTS venue_pitches (
  osm_id TEXT PRIMARY KEY,
  county TEXT NOT NULL,
  sport TEXT,
  name TEXT,
  surface TEXT,
  area_m2 INTEGER,
  lat DOUBLE PRECISION NOT NULL,
  lon DOUBLE PRECISION NOT NULL,
  coords JSONB NOT NULL
);
CREATE INDEX IF NOT EXISTS venue_pitches_place_idx ON venue_pitches (lat, lon);

-- Which county files are loaded, so a file is only loaded again when it changes
CREATE TABLE IF NOT EXISTS venue_imports (
  county TEXT PRIMARY KEY,
  file_hash TEXT NOT NULL,
  osm_date TEXT,
  counts JSONB,
  source TEXT,
  imported_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- How sure each monthly satellite reading is: clear views used and a High, Medium or Low word. moisture is the
-- satellite moisture index (NDMI) of the pitch that month.
ALTER TABLE satellite_months ADD COLUMN IF NOT EXISTS views INTEGER;
ALTER TABLE satellite_months ADD COLUMN IF NOT EXISTS confidence TEXT;
ALTER TABLE satellite_months ADD COLUMN IF NOT EXISTS moisture NUMERIC;

-- Older years of the same pitch (three to six years back), read once in the background, so every month can be
-- compared with what this pitch normally looks like at that time of year
CREATE TABLE IF NOT EXISTS satellite_history (
  analysis_id INTEGER NOT NULL REFERENCES analyses(id) ON DELETE CASCADE,
  month TEXT NOT NULL,
  ndvi NUMERIC,
  coverage NUMERIC NOT NULL DEFAULT 0,
  strong_pct NUMERIC,
  moderate_pct NUMERIC,
  thin_pct NUMERIC,
  views INTEGER,
  method INTEGER NOT NULL DEFAULT 2,
  fetched_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (analysis_id, month)
);

-- Soil wetness from NASA POWER (0 dry to 1 soaked): the top few centimetres and the root zone
ALTER TABLE weather_months ADD COLUMN IF NOT EXISTS soil_top NUMERIC;
ALTER TABLE weather_months ADD COLUMN IF NOT EXISTS soil_root NUMERIC;

-- The usual rain, temperature and soil wetness for each calendar month (1 to 12) in an area, from 2001 on
CREATE TABLE IF NOT EXISTS weather_normals (
  lat_key NUMERIC NOT NULL,
  lon_key NUMERIC NOT NULL,
  cal_month INTEGER NOT NULL,
  rain_mm NUMERIC,
  temp_c NUMERIC,
  soil_root NUMERIC,
  years INTEGER NOT NULL DEFAULT 0,
  fetched_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (lat_key, lon_key, cal_month)
);

-- Air near the pitch by area (about 10 km) and month, from the Copernicus CAMS European air quality model.
-- Averages in µg/m³; aot40 is the summer ozone dose that harms plants (µg/m³ hours above 80, daylight hours only).
CREATE TABLE IF NOT EXISTS air_months (
  lat_key NUMERIC NOT NULL,
  lon_key NUMERIC NOT NULL,
  month TEXT NOT NULL,
  no2 NUMERIC,
  so2 NUMERIC,
  pm10 NUMERIC,
  pm25 NUMERIC,
  o3 NUMERIC,
  aot40 NUMERIC,
  hours INTEGER NOT NULL DEFAULT 0,
  complete BOOLEAN NOT NULL DEFAULT false,
  fetched_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (lat_key, lon_key, month)
);

-- Rain, ground wetness and air over the wider area around a pitch, for the area maps on the month view.
-- key names the source and the box, data holds what came back, so neighbouring clubs share one fetch.
CREATE TABLE IF NOT EXISTS area_grids (
  key TEXT PRIMARY KEY,
  data JSONB NOT NULL,
  fetched_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
