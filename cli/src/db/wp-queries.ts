import type { Pool } from 'mysql2/promise';

export interface WPPost {
  ID: number;
  post_title: string;
  post_content: string;
  post_type: string;
  post_status: string;
}

export async function getVCPosts(pool: Pool, prefix: string): Promise<WPPost[]> {
  const [rows] = await pool.query<any[]>(
    `SELECT ID, post_title, post_content, post_type, post_status
     FROM ${prefix}posts
     WHERE post_content LIKE '%[vc_%'
       AND post_status = 'publish'
     ORDER BY post_type, ID`,
  );
  return rows;
}

export async function getPostMeta(pool: Pool, prefix: string, postId: number, key: string): Promise<string | null> {
  const [rows] = await pool.query<any[]>(
    `SELECT meta_value FROM ${prefix}postmeta WHERE post_id = ? AND meta_key = ? LIMIT 1`,
    [postId, key],
  );
  return rows.length > 0 ? rows[0].meta_value : null;
}

export async function getPostLanguage(pool: Pool, prefix: string, postId: number): Promise<string | null> {
  const [rows] = await pool.query<any[]>(
    `SELECT t.slug FROM ${prefix}term_relationships tr
     JOIN ${prefix}term_taxonomy tt ON tr.term_taxonomy_id = tt.term_taxonomy_id
     JOIN ${prefix}terms t ON tt.term_id = t.term_id
     WHERE tt.taxonomy = 'language' AND tr.object_id = ?`,
    [postId],
  );
  return rows.length > 0 ? rows[0].slug : null;
}

export async function getTranslationPairId(pool: Pool, prefix: string, postId: number): Promise<number | null> {
  // Polylang stores translations via shared term in 'post_translations' taxonomy
  // Each translation group shares the same term, the term's description is a PHP serialized array
  const [rows] = await pool.query<any[]>(
    `SELECT tt.description
     FROM ${prefix}term_relationships tr
     JOIN ${prefix}term_taxonomy tt ON tr.term_taxonomy_id = tt.term_taxonomy_id
     WHERE tt.taxonomy = 'post_translations' AND tr.object_id = ?`,
    [postId],
  );

  if (rows.length === 0) return null;

  // Parse PHP serialized array to find other language post ID
  const desc: string = rows[0].description;
  const idMatches = [...desc.matchAll(/i:(\d+)/g)];
  for (const m of idMatches) {
    const id = parseInt(m[1]);
    if (id !== postId && id > 0) return id;
  }
  return null;
}

export async function saveConvertedContent(
  pool: Pool,
  prefix: string,
  postId: number,
  gutenbergContent: string,
  originalContent: string,
): Promise<void> {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    // Backup original content
    await conn.query(
      `INSERT INTO ${prefix}postmeta (post_id, meta_key, meta_value)
       VALUES (?, '_vc_original_content', ?)
       ON DUPLICATE KEY UPDATE meta_value = VALUES(meta_value)`,
      [postId, originalContent],
    );

    // Update post content
    await conn.query(
      `UPDATE ${prefix}posts SET post_content = ? WHERE ID = ?`,
      [gutenbergContent, postId],
    );

    // Add migration metadata
    await conn.query(
      `INSERT INTO ${prefix}postmeta (post_id, meta_key, meta_value)
       VALUES (?, '_vc2gut_status', 'converted')
       ON DUPLICATE KEY UPDATE meta_value = 'converted'`,
      [postId],
    );
    await conn.query(
      `INSERT INTO ${prefix}postmeta (post_id, meta_key, meta_value)
       VALUES (?, '_vc2gut_converted_at', NOW())
       ON DUPLICATE KEY UPDATE meta_value = NOW()`,
      [postId],
    );

    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}
