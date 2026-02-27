/**
 * VC2Gut CLI entry point.
 *
 * Startup flow:
 * 1. Discover WP config
 * 2. Initialize SQLite
 * 3. Connect MySQL
 * 4. Scan posts (if first run or --scan flag)
 * 5. Start Express server
 */

import 'dotenv/config';
import { resolve } from 'path';
import { existsSync } from 'fs';
import { discoverConfig, createConnection } from './db/mysql-client';
import { AppDB } from './db/app-db';
import { startServer } from './server/server';
import { scanWordPress } from './server/routes';

const DATA_DIR = resolve(process.cwd(), 'data');
const DB_PATH = resolve(DATA_DIR, 'vc2gut.db');
const PORT = parseInt(process.env.PORT || '3001');

async function main() {
  console.log('VC2Gut - Visual Composer to Gutenberg Migration Tool');
  console.log('====================================================\n');

  // 1. Discover WP config
  console.log('Discovering WordPress configuration...');
  const dbConfig = discoverConfig();
  console.log(`  Database: ${dbConfig.database} @ ${dbConfig.host}`);
  console.log(`  Table prefix: ${dbConfig.table_prefix}`);

  // 2. Initialize SQLite
  if (!existsSync(DATA_DIR)) {
    const { mkdirSync } = await import('fs');
    mkdirSync(DATA_DIR, { recursive: true });
  }
  const appDb = new AppDB(DB_PATH);
  console.log(`  App database: ${DB_PATH}`);

  // 3. Connect MySQL
  console.log('\nConnecting to WordPress database...');
  const wpPool = createConnection(dbConfig);

  // Verify connection
  try {
    await wpPool.query('SELECT 1');
    console.log('  Connected successfully');
  } catch (err) {
    console.error('  Failed to connect to WordPress database:', err);
    console.log('  Server will start but scan/accept features will be unavailable.');
  }

  // 4. Clear cached conversions so converter changes take effect
  const cleared = appDb.clearAllConversions();
  if (cleared > 0) {
    console.log(`\nCleared ${cleared} cached conversions (will re-convert on view)`);
  }

  // 5. Scan if first run or --scan flag
  const shouldScan = process.argv.includes('--scan') || appDb.getStats().total === 0;
  if (shouldScan) {
    console.log('\nScanning WordPress for Visual Composer content...');
    try {
      const result = await scanWordPress(appDb, wpPool, dbConfig.table_prefix);
      console.log(`  Found ${result.scanned} posts with ${result.patterns} unique patterns`);
    } catch (err) {
      console.error('  Scan failed:', err);
      console.log('  You can trigger a scan later via the API or UI.');
    }
  } else {
    const stats = appDb.getStats();
    console.log(`\nUsing existing data: ${stats.total} posts, ${stats.patterns} patterns`);
  }

  // 6. Start Express server
  startServer({ appDb, wpPool, wpPrefix: dbConfig.table_prefix }, PORT);
}

main().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});
