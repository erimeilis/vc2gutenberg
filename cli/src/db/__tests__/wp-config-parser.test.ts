import { describe, it, expect } from 'vitest';
import { parseWPConfig } from '../wp-config-parser';

describe('parseWPConfig', () => {
  it('parses standard wp-config.php defines', () => {
    const content = `
<?php
define( 'DB_NAME', 'my_database' );
define( 'DB_USER', 'my_user' );
define( 'DB_PASSWORD', 'my_pass' );
define( 'DB_HOST', 'localhost' );
define( 'DB_CHARSET', 'utf8mb4' );
$table_prefix = 'wp_';
`;
    const config = parseWPConfig(content);
    expect(config.DB_NAME).toBe('my_database');
    expect(config.DB_USER).toBe('my_user');
    expect(config.DB_PASSWORD).toBe('my_pass');
    expect(config.DB_HOST).toBe('localhost');
    expect(config.DB_CHARSET).toBe('utf8mb4');
    expect(config.table_prefix).toBe('wp_');
  });

  it('handles single-quoted defines', () => {
    const content = `
define('DB_NAME', 'test_db');
define('DB_USER', 'root');
define('DB_PASSWORD', '');
define('DB_HOST', '127.0.0.1');
$table_prefix = 'test_';
`;
    const config = parseWPConfig(content);
    expect(config.DB_NAME).toBe('test_db');
    expect(config.DB_PASSWORD).toBe('');
    expect(config.table_prefix).toBe('test_');
  });

  it('handles double-quoted defines', () => {
    const content = `
define("DB_NAME", "prod_db");
define("DB_USER", "admin");
define("DB_PASSWORD", "s3cr3t");
define("DB_HOST", "db.server.com:3307");
$table_prefix = "cms_";
`;
    const config = parseWPConfig(content);
    expect(config.DB_NAME).toBe('prod_db');
    expect(config.DB_HOST).toBe('db.server.com:3307');
    expect(config.table_prefix).toBe('cms_');
  });

  it('throws on missing required fields', () => {
    const content = `define('DB_NAME', 'test');`;
    expect(() => parseWPConfig(content)).toThrow();
  });
});
