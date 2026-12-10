// oramara/backend/src/scripts/loadVenues.js
// Loads the venue directory county files (src/data/venues) into the database now, without a server restart.
// Usage: npm run load-venues
import 'dotenv/config';
import { pool } from '../db.js';
import { ensureSchema } from '../setup.js';
import { loadVenueFiles } from '../services/venueDirectory.js';

try {
  await ensureSchema();
  const done = await loadVenueFiles();
  console.log(done.length ? `Loaded: ${done.join(', ')}` : 'Every county file is already loaded');
} catch (err) {
  console.error('Loading the venue directory failed:', err.message || err.code || String(err));
  process.exitCode = 1;
} finally {
  await pool.end();
}
