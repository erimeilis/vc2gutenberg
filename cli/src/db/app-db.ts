import Database from 'better-sqlite3';

export interface PatternRow {
  id: number;
  fingerprint: string;
  name: string | null;
  post_count: number;
  accepted_count: number;
  block_recipe: string | null;
  created_at: string;
}

export interface PostRow {
  post_id: number;
  post_type: string;
  lang: string | null;
  translation_pair_id: number | null;
  pattern_id: number;
  fingerprint: string;
  status: string;
  original_content: string;
  converted_content: string;
  user_edited_content: string | null;
  flagged_elements: string | null;
  reject_note: string | null;
  converted_at: string | null;
  accepted_at: string | null;
  faq_count: number;
}

export interface UpsertPostInput {
  post_id: number;
  post_type: string;
  lang?: string | null;
  translation_pair_id?: number | null;
  pattern_id: number;
  fingerprint: string;
  original_content: string;
  converted_content: string;
  flagged_elements?: string | null;
  faq_count?: number;
}

export interface Stats {
  total: number;
  pending: number;
  accepted: number;
  rejected: number;
  skipped: number;
  patterns: number;
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS patterns (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  fingerprint TEXT UNIQUE NOT NULL,
  name TEXT,
  post_count INTEGER DEFAULT 0,
  accepted_count INTEGER DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS posts (
  post_id INTEGER PRIMARY KEY,
  post_type TEXT NOT NULL,
  lang TEXT,
  translation_pair_id INTEGER,
  pattern_id INTEGER REFERENCES patterns(id),
  fingerprint TEXT NOT NULL,
  status TEXT DEFAULT 'pending',
  original_content TEXT,
  converted_content TEXT,
  user_edited_content TEXT,
  flagged_elements TEXT,
  reject_note TEXT,
  converted_at DATETIME,
  accepted_at DATETIME
);

CREATE TABLE IF NOT EXISTS sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  started_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  ended_at DATETIME,
  posts_reviewed INTEGER DEFAULT 0,
  posts_accepted INTEGER DEFAULT 0,
  posts_rejected INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT
);

CREATE INDEX IF NOT EXISTS idx_posts_pattern ON posts(pattern_id);
CREATE INDEX IF NOT EXISTS idx_posts_status ON posts(status);
CREATE INDEX IF NOT EXISTS idx_posts_fingerprint ON posts(fingerprint);
CREATE INDEX IF NOT EXISTS idx_posts_lang ON posts(lang);
CREATE INDEX IF NOT EXISTS idx_posts_post_type ON posts(post_type);
CREATE INDEX IF NOT EXISTS idx_posts_status_pattern ON posts(status, pattern_id);
`;

const DEFAULT_SETTINGS: Record<string, string> = {
  theme: 'dark',
  locale: 'en',
  auto_sync_translations: 'true',
};

export class AppDB {
  private db: Database.Database;

  constructor(dbPath: string) {
    this.db = new Database(dbPath);
    this.db.pragma('journal_mode = WAL');
    this.db.pragma('foreign_keys = ON');
    this.initSchema();
  }

  private initSchema(): void {
    this.db.exec(SCHEMA);

    // Migrate: add block_recipe column if missing
    try {
      this.db.exec('ALTER TABLE patterns ADD COLUMN block_recipe TEXT');
    } catch {
      // Column already exists
    }

    // Migrate: add faq_count column if missing
    try {
      this.db.exec('ALTER TABLE posts ADD COLUMN faq_count INTEGER DEFAULT 0');
    } catch {
      // Column already exists
    }

    // Insert default settings if not present
    const insertSetting = this.db.prepare(
      'INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)',
    );
    const tx = this.db.transaction(() => {
      for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
        insertSetting.run(key, value);
      }
    });
    tx();
  }

  listTables(): string[] {
    const rows = this.db
      .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'")
      .all() as { name: string }[];
    return rows.map((r) => r.name);
  }

  // Settings
  getSetting(key: string): string | null {
    const row = this.db.prepare('SELECT value FROM settings WHERE key = ?').get(key) as { value: string } | undefined;
    return row?.value ?? null;
  }

  setSetting(key: string, value: string): void {
    this.db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)').run(key, value);
  }

  getAllSettings(): Record<string, string> {
    const rows = this.db.prepare('SELECT key, value FROM settings').all() as { key: string; value: string }[];
    const settings: Record<string, string> = {};
    for (const row of rows) {
      settings[row.key] = row.value;
    }
    return settings;
  }

  // Patterns
  upsertPattern(fingerprint: string, postCount: number): number {
    this.db
      .prepare(
        `INSERT INTO patterns (fingerprint, post_count) VALUES (?, ?)
         ON CONFLICT(fingerprint) DO UPDATE SET post_count = ?`,
      )
      .run(fingerprint, postCount, postCount);

    const row = this.db.prepare('SELECT id FROM patterns WHERE fingerprint = ?').get(fingerprint) as { id: number };
    return row.id;
  }

  getPattern(fingerprint: string): PatternRow | undefined {
    return this.db.prepare('SELECT * FROM patterns WHERE fingerprint = ?').get(fingerprint) as PatternRow | undefined;
  }

  getPatternById(id: number): PatternRow | undefined {
    return this.db.prepare('SELECT * FROM patterns WHERE id = ?').get(id) as PatternRow | undefined;
  }

  getAllPatterns(): PatternRow[] {
    return this.db.prepare('SELECT * FROM patterns ORDER BY post_count DESC').all() as PatternRow[];
  }

  updatePatternName(id: number, name: string): void {
    this.db.prepare('UPDATE patterns SET name = ? WHERE id = ?').run(name, id);
  }

  incrementPatternAccepted(patternId: number): void {
    this.db.prepare('UPDATE patterns SET accepted_count = accepted_count + 1 WHERE id = ?').run(patternId);
  }

  updatePatternRecipe(patternId: number, recipe: string | null): void {
    this.db.prepare('UPDATE patterns SET block_recipe = ? WHERE id = ?').run(recipe, patternId);
  }

  // Posts
  upsertPost(input: UpsertPostInput): void {
    this.db
      .prepare(
        `INSERT INTO posts (post_id, post_type, lang, translation_pair_id, pattern_id, fingerprint, original_content, converted_content, flagged_elements, faq_count, converted_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
         ON CONFLICT(post_id) DO UPDATE SET
           post_type = excluded.post_type,
           lang = excluded.lang,
           translation_pair_id = excluded.translation_pair_id,
           pattern_id = excluded.pattern_id,
           fingerprint = excluded.fingerprint,
           original_content = excluded.original_content,
           converted_content = excluded.converted_content,
           flagged_elements = excluded.flagged_elements,
           faq_count = excluded.faq_count,
           converted_at = datetime('now')`,
      )
      .run(
        input.post_id,
        input.post_type,
        input.lang ?? null,
        input.translation_pair_id ?? null,
        input.pattern_id,
        input.fingerprint,
        input.original_content,
        input.converted_content,
        input.flagged_elements ?? null,
        input.faq_count ?? 0,
      );
  }

  getPost(postId: number): PostRow | undefined {
    return this.db.prepare('SELECT * FROM posts WHERE post_id = ?').get(postId) as PostRow | undefined;
  }

  getPostsByPattern(patternId: number): PostRow[] {
    return this.db.prepare('SELECT * FROM posts WHERE pattern_id = ? ORDER BY post_id').all(patternId) as PostRow[];
  }

  getNextPendingPost(patternId: number, excludePostId?: number): PostRow | undefined {
    if (excludePostId) {
      return this.db.prepare(
        'SELECT * FROM posts WHERE pattern_id = ? AND status = ? AND post_id != ? ORDER BY post_id LIMIT 1',
      ).get(patternId, 'pending', excludePostId) as PostRow | undefined;
    }
    return this.db.prepare(
      'SELECT * FROM posts WHERE pattern_id = ? AND status = ? ORDER BY post_id LIMIT 1',
    ).get(patternId, 'pending') as PostRow | undefined;
  }

  countPendingPosts(patternId: number): number {
    const row = this.db.prepare(
      'SELECT COUNT(*) as count FROM posts WHERE pattern_id = ? AND status = ?',
    ).get(patternId, 'pending') as { count: number };
    return row.count;
  }

  getPosts(filters?: { status?: string; pattern_id?: number; lang?: string; post_type?: string; search?: string; flagType?: string }): PostRow[] {
    let sql = 'SELECT * FROM posts WHERE 1=1';
    const params: unknown[] = [];

    if (filters?.status) {
      sql += ' AND status = ?';
      params.push(filters.status);
    }
    if (filters?.pattern_id) {
      sql += ' AND pattern_id = ?';
      params.push(filters.pattern_id);
    }
    if (filters?.lang) {
      sql += ' AND lang = ?';
      params.push(filters.lang);
    }
    if (filters?.post_type) {
      sql += ' AND post_type = ?';
      params.push(filters.post_type);
    }
    if (filters?.search) {
      // Search in original_content and converted_content (case-insensitive via LIKE)
      sql += ' AND (original_content LIKE ? OR converted_content LIKE ? OR user_edited_content LIKE ?)';
      const searchPattern = `%${filters.search}%`;
      params.push(searchPattern, searchPattern, searchPattern);
    }
    if (filters?.flagType) {
      // Filter by flag type in JSON flagged_elements column
      // flagged_elements is stored as JSON array: [{"type":"accordion",...},...]
      sql += ' AND flagged_elements LIKE ?';
      params.push(`%"type":"${filters.flagType}"%`);
    }

    sql += ' ORDER BY pattern_id, post_id';
    return this.db.prepare(sql).all(...params) as PostRow[];
  }

  updatePostStatus(postId: number, status: string, note?: string): void {
    const acceptedAt = status === 'accepted' ? "datetime('now')" : 'accepted_at';
    this.db
      .prepare(
        `UPDATE posts SET status = ?, reject_note = ?, accepted_at = ${status === 'accepted' ? "datetime('now')" : 'accepted_at'} WHERE post_id = ?`,
      )
      .run(status, note ?? null, postId);

    // Update pattern accepted count
    if (status === 'accepted') {
      const post = this.getPost(postId);
      if (post) {
        this.incrementPatternAccepted(post.pattern_id);
      }
    }
  }

  updatePostContent(postId: number, content: string): void {
    this.db.prepare('UPDATE posts SET user_edited_content = ? WHERE post_id = ?').run(content, postId);
  }

  updatePostConversion(postId: number, convertedContent: string, flaggedElements: string | null): void {
    this.db.prepare('UPDATE posts SET converted_content = ?, flagged_elements = ? WHERE post_id = ?')
      .run(convertedContent, flaggedElements, postId);
  }

  clearAllConversions(): number {
    const result = this.db.prepare('UPDATE posts SET converted_content = NULL, flagged_elements = NULL WHERE user_edited_content IS NULL').run();
    return result.changes;
  }

  // Stats
  getStats(): Stats {
    const statusRows = this.db.prepare(
      "SELECT status, COUNT(*) as count FROM posts GROUP BY status",
    ).all() as { status: string; count: number }[];
    const patterns = (this.db.prepare('SELECT COUNT(*) as count FROM patterns').get() as { count: number }).count;

    const counts: Record<string, number> = {};
    let total = 0;
    for (const row of statusRows) {
      counts[row.status] = row.count;
      total += row.count;
    }

    return {
      total,
      pending: counts['pending'] ?? 0,
      accepted: counts['accepted'] ?? 0,
      rejected: counts['rejected'] ?? 0,
      skipped: counts['skipped'] ?? 0,
      patterns,
    };
  }

  // Batch operations
  batchUpsertPosts(inputs: UpsertPostInput[]): void {
    const tx = this.db.transaction(() => {
      for (const input of inputs) {
        this.upsertPost(input);
      }
    });
    tx();
  }

  // Clear all data (for re-scan)
  clearAll(): void {
    const tx = this.db.transaction(() => {
      this.db.exec('DELETE FROM posts');
      this.db.exec('DELETE FROM patterns');
    });
    tx();
  }

  close(): void {
    this.db.close();
  }
}
