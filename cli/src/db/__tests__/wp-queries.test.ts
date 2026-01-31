import { describe, it, expect } from 'vitest';

// These tests require a live MySQL connection
// Run manually with: WP_DB_NAME=... npx vitest run cli/src/db/__tests__/wp-queries.test.ts
const SKIP = !process.env.WP_DB_NAME;

describe.skipIf(SKIP)('wp-queries (integration)', () => {
  it('placeholder for manual integration tests', () => {
    expect(true).toBe(true);
  });
});
