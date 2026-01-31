export interface WPConfig {
  DB_NAME: string;
  DB_USER: string;
  DB_PASSWORD: string;
  DB_HOST: string;
  DB_CHARSET: string;
  table_prefix: string;
}

export function parseWPConfig(content: string): WPConfig {
  const defines: Record<string, string> = {};

  // Match define('KEY', 'VALUE') or define("KEY", "VALUE") with optional spaces
  const defineRegex = /define\s*\(\s*['"](\w+)['"]\s*,\s*['"](.*?)['"]\s*\)/g;
  let match: RegExpExecArray | null;
  while ((match = defineRegex.exec(content)) !== null) {
    defines[match[1]] = match[2];
  }

  // Match $table_prefix = 'value';
  const prefixMatch = content.match(/\$table_prefix\s*=\s*['"](.*?)['"]/);
  const table_prefix = prefixMatch?.[1] ?? 'wp_';

  const required = ['DB_NAME', 'DB_USER', 'DB_HOST'];
  for (const key of required) {
    if (!(key in defines)) {
      throw new Error(`Missing required define: ${key} in wp-config.php`);
    }
  }

  return {
    DB_NAME: defines.DB_NAME,
    DB_USER: defines.DB_USER,
    DB_PASSWORD: defines.DB_PASSWORD ?? '',
    DB_HOST: defines.DB_HOST,
    DB_CHARSET: defines.DB_CHARSET ?? 'utf8mb4',
    table_prefix,
  };
}
