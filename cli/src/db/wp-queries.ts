import type { Pool } from 'mysql2/promise';

/**
 * Get WordPress site URL from options table.
 */
export async function getSiteUrl(pool: Pool, prefix: string): Promise<string | null> {
  const [rows] = await pool.query<any[]>(
    `SELECT option_value FROM ${prefix}options WHERE option_name = 'siteurl' LIMIT 1`,
  );
  return rows.length > 0 ? rows[0].option_value : null;
}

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
       AND post_status NOT IN ('inherit', 'auto-draft', 'trash')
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

/**
 * Get attachment URL for a WordPress media item.
 * Uses guid (full URL) from wp_posts where post_type='attachment'.
 */
export async function getAttachmentUrl(pool: Pool, prefix: string, attachmentId: number): Promise<string | null> {
  const [rows] = await pool.query<any[]>(
    `SELECT guid FROM ${prefix}posts WHERE ID = ? AND post_type = 'attachment' LIMIT 1`,
    [attachmentId],
  );
  return rows.length > 0 ? rows[0].guid : null;
}

/**
 * Batch-resolve attachment URLs for multiple IDs in a single query.
 */
export async function getAttachmentUrls(pool: Pool, prefix: string, attachmentIds: number[]): Promise<Map<number, string>> {
  const map = new Map<number, string>();
  if (attachmentIds.length === 0) return map;

  const placeholders = attachmentIds.map(() => '?').join(',');
  const [rows] = await pool.query<any[]>(
    `SELECT ID, guid FROM ${prefix}posts WHERE ID IN (${placeholders}) AND post_type = 'attachment'`,
    attachmentIds,
  );
  for (const row of rows) {
    map.set(row.ID, row.guid);
  }
  return map;
}

/**
 * Batch-fetch a specific meta key for multiple post IDs in one query.
 */
export async function getBulkPostMeta(
  pool: Pool, prefix: string, postIds: number[], metaKey: string,
): Promise<Map<number, string>> {
  const map = new Map<number, string>();
  if (postIds.length === 0) return map;

  const placeholders = postIds.map(() => '?').join(',');
  const [rows] = await pool.query<any[]>(
    `SELECT post_id, meta_value FROM ${prefix}postmeta
     WHERE post_id IN (${placeholders}) AND meta_key = ?`,
    [...postIds, metaKey],
  );
  for (const row of rows) {
    map.set(row.post_id, row.meta_value);
  }
  return map;
}

/**
 * Batch-fetch languages for multiple post IDs in one query.
 */
export async function getBulkPostLanguages(
  pool: Pool, prefix: string, postIds: number[],
): Promise<Map<number, string>> {
  const map = new Map<number, string>();
  if (postIds.length === 0) return map;

  const placeholders = postIds.map(() => '?').join(',');
  const [rows] = await pool.query<any[]>(
    `SELECT tr.object_id, t.slug FROM ${prefix}term_relationships tr
     JOIN ${prefix}term_taxonomy tt ON tr.term_taxonomy_id = tt.term_taxonomy_id
     JOIN ${prefix}terms t ON tt.term_id = t.term_id
     WHERE tt.taxonomy = 'language' AND tr.object_id IN (${placeholders})`,
    postIds,
  );
  for (const row of rows) {
    map.set(row.object_id, row.slug);
  }
  return map;
}

/**
 * Batch-fetch translation pair IDs for multiple post IDs in one query.
 */
export async function getBulkTranslationPairIds(
  pool: Pool, prefix: string, postIds: number[],
): Promise<Map<number, number>> {
  const map = new Map<number, number>();
  if (postIds.length === 0) return map;

  const placeholders = postIds.map(() => '?').join(',');
  const [rows] = await pool.query<any[]>(
    `SELECT tr.object_id, tt.description FROM ${prefix}term_relationships tr
     JOIN ${prefix}term_taxonomy tt ON tr.term_taxonomy_id = tt.term_taxonomy_id
     WHERE tt.taxonomy = 'post_translations' AND tr.object_id IN (${placeholders})`,
    postIds,
  );
  for (const row of rows) {
    const desc: string = row.description;
    const idMatches = [...desc.matchAll(/i:(\d+)/g)];
    for (const m of idMatches) {
      const id = parseInt(m[1]);
      if (id !== row.object_id && id > 0) {
        map.set(row.object_id, id);
        break;
      }
    }
  }
  return map;
}

/**
 * Batch-resolve post titles and permalinks for multiple IDs (for vc_basic_grid conversion).
 * Uses guid as URL since permalink structure may vary.
 */
export async function getPostLinks(pool: Pool, prefix: string, postIds: number[]): Promise<Map<number, { title: string; url: string }>> {
  const map = new Map<number, { title: string; url: string }>();
  if (postIds.length === 0) return map;

  const placeholders = postIds.map(() => '?').join(',');
  const [rows] = await pool.query<any[]>(
    `SELECT ID, post_title, guid FROM ${prefix}posts WHERE ID IN (${placeholders}) AND post_status = 'publish'`,
    postIds,
  );
  for (const row of rows) {
    map.set(row.ID, { title: row.post_title, url: row.guid });
  }
  return map;
}

/**
 * Parse post IDs from a PHP serialized array.
 * ACF stores relationship values as strings: a:2:{i:0;s:3:"123";i:1;s:3:"456";}
 * but may also store as integers: a:2:{i:0;i:123;i:1;i:456;}
 * We need to extract the VALUES (not the array indices).
 */
export function parseSerializedIds(serialized: string, target: Set<number>): void {
  // Match key;value pairs in PHP serialized arrays.
  // Format: i:<index>;s:<len>:"<value>"; (string values)
  //    or:  i:<index>;i:<value>;          (integer values)
  // We use a regex that captures pairs: index followed by value.
  const stringValues = [...serialized.matchAll(/s:\d+:"(\d+)"/g)];
  for (const m of stringValues) {
    const id = parseInt(m[1]);
    if (id > 0) target.add(id);
  }

  // Also handle integer-stored values by matching i:INDEX;i:VALUE pairs
  // The pattern matches the value part of each i:key;i:value pair
  const intPairs = [...serialized.matchAll(/i:\d+;i:(\d+)/g)];
  for (const m of intPairs) {
    const id = parseInt(m[1]);
    if (id > 0) target.add(id);
  }
}

export interface LinkedFaq {
  id: number;
  title: string;
  answer: string;
  answerShort: string | null;
}

/**
 * Get FAQ CPT posts linked to a page/post.
 * Checks two sources:
 * 1. ACF 'faq_items' relationship field on the page (manually selected FAQs)
 * 2. FAQ posts where 'source_post' = this page ID (reverse lookup)
 */
export async function getLinkedFaqs(pool: Pool, prefix: string, postId: number): Promise<LinkedFaq[]> {
  const faqIds = new Set<number>();

  // 1. Get faq_items ACF field (serialized PHP array of IDs)
  const faqItemsMeta = await getPostMeta(pool, prefix, postId, 'faq_items');
  if (faqItemsMeta) {
    parseSerializedIds(faqItemsMeta, faqIds);
  }

  // 2. Reverse lookup: find FAQ posts where source_post = postId
  // ACF stores relationship as serialized array, so we search for the pattern
  const [reverseRows] = await pool.query<any[]>(
    `SELECT pm.post_id FROM ${prefix}postmeta pm
     JOIN ${prefix}posts p ON pm.post_id = p.ID
     WHERE pm.meta_key = 'source_post'
       AND (pm.meta_value LIKE ? OR pm.meta_value = ?)
       AND p.post_type = 'faq'
       AND p.post_status = 'publish'`,
    [`%i:${postId}%`, String(postId)],
  );
  for (const row of reverseRows) {
    faqIds.add(row.post_id);
  }

  if (faqIds.size === 0) return [];

  // Fetch FAQ details
  const idsArray = [...faqIds];
  const placeholders = idsArray.map(() => '?').join(',');
  const [faqRows] = await pool.query<any[]>(
    `SELECT ID, post_title, post_content FROM ${prefix}posts
     WHERE ID IN (${placeholders}) AND post_type = 'faq' AND post_status = 'publish'`,
    idsArray,
  );

  // Fetch ACF fields for answers
  const [metaRows] = await pool.query<any[]>(
    `SELECT post_id, meta_key, meta_value FROM ${prefix}postmeta
     WHERE post_id IN (${placeholders}) AND meta_key IN ('faq_answer', 'faq_answer_short')`,
    idsArray,
  );

  const metaMap = new Map<number, { answer?: string; answerShort?: string }>();
  for (const row of metaRows) {
    if (!metaMap.has(row.post_id)) metaMap.set(row.post_id, {});
    if (row.meta_key === 'faq_answer') metaMap.get(row.post_id)!.answer = row.meta_value;
    if (row.meta_key === 'faq_answer_short') metaMap.get(row.post_id)!.answerShort = row.meta_value;
  }

  const faqs: LinkedFaq[] = [];
  for (const row of faqRows) {
    const meta = metaMap.get(row.ID) || {};
    faqs.push({
      id: row.ID,
      title: row.post_title,
      answer: meta.answer || row.post_content || '',
      answerShort: meta.answerShort || null,
    });
  }

  return faqs;
}

/**
 * Check if FAQ block is enabled on a page (ACF 'enable_faq' field)
 */
export async function isFaqEnabled(pool: Pool, prefix: string, postId: number): Promise<boolean> {
  const enableFaq = await getPostMeta(pool, prefix, postId, 'enable_faq');
  // ACF stores true_false as '1' or '0' (or empty)
  return enableFaq === '1';
}

/**
 * Bulk-fetch FAQ counts for multiple post IDs.
 * Counts both faq_items (forward) and source_post (reverse) relationships.
 */
export async function getBulkFaqCounts(pool: Pool, prefix: string, postIds: number[]): Promise<Map<number, number>> {
  const map = new Map<number, number>();
  if (postIds.length === 0) return map;

  // Initialize all to 0
  for (const id of postIds) {
    map.set(id, 0);
  }

  // 1. Get faq_items counts (forward relationship)
  const placeholders = postIds.map(() => '?').join(',');
  const [faqItemsRows] = await pool.query<any[]>(
    `SELECT post_id, meta_value FROM ${prefix}postmeta
     WHERE post_id IN (${placeholders}) AND meta_key = 'faq_items' AND meta_value != ''`,
    postIds,
  );

  for (const row of faqItemsRows) {
    const ids = new Set<number>();
    parseSerializedIds(row.meta_value as string, ids);
    map.set(row.post_id, (map.get(row.post_id) ?? 0) + ids.size);
  }

  // 2. Get reverse lookup counts (FAQ posts where source_post = this post)
  // Build patterns to search for each post ID in source_post field
  const reversePatterns: string[] = [];
  const reverseParams: (string | number)[] = [];
  for (const postId of postIds) {
    reversePatterns.push('pm.meta_value LIKE ?');
    reverseParams.push(`%i:${postId}%`);
    reversePatterns.push('pm.meta_value = ?');
    reverseParams.push(String(postId));
  }

  if (reversePatterns.length > 0) {
    const [reverseRows] = await pool.query<any[]>(
      `SELECT pm.meta_value, p.ID as faq_id FROM ${prefix}postmeta pm
       JOIN ${prefix}posts p ON pm.post_id = p.ID
       WHERE pm.meta_key = 'source_post'
         AND (${reversePatterns.join(' OR ')})
         AND p.post_type = 'faq'
         AND p.post_status = 'publish'`,
      reverseParams,
    );

    // For each FAQ found, figure out which post it links to
    for (const row of reverseRows) {
      const sourceValue = row.meta_value as string;
      // Check which post ID this FAQ links to
      for (const postId of postIds) {
        if (sourceValue.includes(`i:${postId}`) || sourceValue === String(postId)) {
          map.set(postId, (map.get(postId) ?? 0) + 1);
          break;
        }
      }
    }
  }

  return map;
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
