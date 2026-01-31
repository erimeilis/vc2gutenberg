import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { AppDB } from '../app-db';

const TEST_DB = ':memory:';

describe('AppDB', () => {
  let db: AppDB;

  beforeEach(() => {
    db = new AppDB(TEST_DB);
  });

  afterEach(() => {
    db.close();
  });

  it('initializes schema on creation', () => {
    const tables = db.listTables();
    expect(tables).toContain('patterns');
    expect(tables).toContain('posts');
    expect(tables).toContain('sessions');
    expect(tables).toContain('settings');
  });

  it('has default settings', () => {
    expect(db.getSetting('theme')).toBe('dark');
    expect(db.getSetting('locale')).toBe('en');
  });

  it('can update settings', () => {
    db.setSetting('theme', 'light');
    expect(db.getSetting('theme')).toBe('light');
  });

  it('can insert and retrieve a pattern', () => {
    const id = db.upsertPattern('abc123', 3);
    const pattern = db.getPattern('abc123');
    expect(pattern).toBeDefined();
    expect(pattern!.fingerprint).toBe('abc123');
    expect(pattern!.post_count).toBe(3);
  });

  it('can insert and retrieve a post', () => {
    const patternId = db.upsertPattern('fp1', 1);
    db.upsertPost({
      post_id: 100,
      post_type: 'page',
      lang: 'uk',
      translation_pair_id: 200,
      pattern_id: patternId,
      fingerprint: 'fp1',
      original_content: '[vc_row]...[/vc_row]',
      converted_content: '<!-- wp:paragraph --><p>...</p><!-- /wp:paragraph -->',
    });

    const post = db.getPost(100);
    expect(post).toBeDefined();
    expect(post!.post_type).toBe('page');
    expect(post!.lang).toBe('uk');
    expect(post!.status).toBe('pending');
  });

  it('can update post status', () => {
    const patternId = db.upsertPattern('fp1', 1);
    db.upsertPost({
      post_id: 100,
      post_type: 'page',
      lang: 'uk',
      pattern_id: patternId,
      fingerprint: 'fp1',
      original_content: 'test',
      converted_content: 'test',
    });

    db.updatePostStatus(100, 'accepted');
    const post = db.getPost(100);
    expect(post!.status).toBe('accepted');
    expect(post!.accepted_at).toBeDefined();
  });

  it('can get posts by pattern', () => {
    const patternId = db.upsertPattern('fp1', 2);
    db.upsertPost({ post_id: 1, post_type: 'page', lang: 'uk', pattern_id: patternId, fingerprint: 'fp1', original_content: 'a', converted_content: 'b' });
    db.upsertPost({ post_id: 2, post_type: 'page', lang: 'ru', pattern_id: patternId, fingerprint: 'fp1', original_content: 'c', converted_content: 'd' });

    const posts = db.getPostsByPattern(patternId);
    expect(posts).toHaveLength(2);
  });

  it('can get stats', () => {
    const patternId = db.upsertPattern('fp1', 2);
    db.upsertPost({ post_id: 1, post_type: 'page', lang: 'uk', pattern_id: patternId, fingerprint: 'fp1', original_content: 'a', converted_content: 'b' });
    db.upsertPost({ post_id: 2, post_type: 'page', lang: 'ru', pattern_id: patternId, fingerprint: 'fp1', original_content: 'c', converted_content: 'd' });
    db.updatePostStatus(1, 'accepted');

    const stats = db.getStats();
    expect(stats.total).toBe(2);
    expect(stats.pending).toBe(1);
    expect(stats.accepted).toBe(1);
  });
});
