import { describe, it, expect } from 'vitest';
import { parseSerializedIds } from '../wp-queries.js';

describe('parseSerializedIds', () => {
  it('parses string-stored IDs (ACF relationship default)', () => {
    // ACF stores relationship values as strings
    const serialized = 'a:3:{i:0;s:6:"127130";i:1;s:6:"127141";i:2;s:6:"127145";}';
    const ids = new Set<number>();
    parseSerializedIds(serialized, ids);
    expect(ids).toEqual(new Set([127130, 127141, 127145]));
  });

  it('parses integer-stored IDs', () => {
    const serialized = 'a:3:{i:0;i:127130;i:1;i:127141;i:2;i:127145;}';
    const ids = new Set<number>();
    parseSerializedIds(serialized, ids);
    expect(ids).toEqual(new Set([127130, 127141, 127145]));
  });

  it('handles mixed string and integer values', () => {
    const serialized = 'a:2:{i:0;s:5:"12345";i:1;i:67890;}';
    const ids = new Set<number>();
    parseSerializedIds(serialized, ids);
    expect(ids).toEqual(new Set([12345, 67890]));
  });

  it('handles 10 items (real-world case)', () => {
    const serialized =
      'a:10:{i:0;s:6:"127130";i:1;s:6:"127141";i:2;s:6:"127145";i:3;s:6:"127148";' +
      'i:4;s:6:"127152";i:5;s:6:"127155";i:6;s:6:"127158";i:7;s:6:"127161";' +
      'i:8;s:6:"127164";i:9;s:6:"127167";}';
    const ids = new Set<number>();
    parseSerializedIds(serialized, ids);
    expect(ids.size).toBe(10);
    expect(ids).toContain(127130);
    expect(ids).toContain(127167);
  });

  it('returns empty set for empty string', () => {
    const ids = new Set<number>();
    parseSerializedIds('', ids);
    expect(ids.size).toBe(0);
  });

  it('deduplicates IDs', () => {
    const serialized = 'a:2:{i:0;s:3:"123";i:1;s:3:"123";}';
    const ids = new Set<number>();
    parseSerializedIds(serialized, ids);
    expect(ids.size).toBe(1);
    expect(ids).toContain(123);
  });

  it('ignores zero IDs', () => {
    const serialized = 'a:2:{i:0;s:1:"0";i:1;s:3:"456";}';
    const ids = new Set<number>();
    parseSerializedIds(serialized, ids);
    expect(ids).toEqual(new Set([456]));
  });
});
