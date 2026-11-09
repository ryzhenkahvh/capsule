// Creates or updates tables. Run once per deploy: `npm run migrate`.
import { migrate, pool } from './index.js';

try {
  await migrate();
  console.log('Database schema is up to date.');
} finally {
  await pool.end();
}
