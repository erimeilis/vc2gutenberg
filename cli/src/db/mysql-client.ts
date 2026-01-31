import mysql from 'mysql2/promise';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { config as loadEnv } from 'dotenv';
import { parseWPConfig, type WPConfig } from './wp-config-parser';

export interface DBConfig {
  host: string;
  port: number;
  user: string;
  password: string;
  database: string;
  table_prefix: string;
}

export function discoverConfig(wpRoot?: string): DBConfig {
  // Priority 1: .env in vc2gut root
  const envPath = resolve(process.cwd(), '.env');
  if (existsSync(envPath)) {
    loadEnv({ path: envPath });
  }

  // Check for connection string
  if (process.env.WP_DATABASE_URL) {
    const url = new URL(process.env.WP_DATABASE_URL);
    return {
      host: url.hostname,
      port: parseInt(url.port) || 3306,
      user: url.username,
      password: url.password,
      database: url.pathname.slice(1),
      table_prefix: process.env.WP_TABLE_PREFIX ?? 'wp_',
    };
  }

  // Check for individual env vars
  if (process.env.WP_DB_NAME) {
    return {
      host: process.env.WP_DB_HOST ?? 'localhost',
      port: parseInt(process.env.WP_DB_PORT ?? '3306'),
      user: process.env.WP_DB_USER ?? 'root',
      password: process.env.WP_DB_PASSWORD ?? '',
      database: process.env.WP_DB_NAME,
      table_prefix: process.env.WP_TABLE_PREFIX ?? 'wp_',
    };
  }

  // Priority 2: Auto-discover from wp-config.php
  const searchPaths = wpRoot
    ? [resolve(wpRoot, 'wp-config.php'), resolve(wpRoot, '..', 'wp-config.php')]
    : [
        resolve(process.cwd(), '..', 'wp-config.php'),
        resolve(process.cwd(), '..', '..', 'wp-config.php'),
      ];

  for (const configPath of searchPaths) {
    if (existsSync(configPath)) {
      const content = readFileSync(configPath, 'utf-8');
      const wpConfig = parseWPConfig(content);
      const [host, port] = wpConfig.DB_HOST.includes(':')
        ? wpConfig.DB_HOST.split(':')
        : [wpConfig.DB_HOST, '3306'];

      return {
        host,
        port: parseInt(port),
        user: wpConfig.DB_USER,
        password: wpConfig.DB_PASSWORD,
        database: wpConfig.DB_NAME,
        table_prefix: wpConfig.table_prefix,
      };
    }
  }

  throw new Error(
    'Cannot find WordPress database config.\n' +
      'Either:\n' +
      '  1. Run vc2gut from a WordPress project directory\n' +
      '  2. Create .env with WP_DB_NAME, WP_DB_USER, etc.\n' +
      '  3. Set WP_DATABASE_URL in .env',
  );
}

export async function createConnection(config: DBConfig) {
  return mysql.createPool({
    host: config.host,
    port: config.port,
    user: config.user,
    password: config.password,
    database: config.database,
    waitForConnections: true,
    connectionLimit: 5,
  });
}
