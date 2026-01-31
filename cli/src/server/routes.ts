/**
 * Express API routes for VC2Gut.
 *
 * All endpoints are prefixed with /api and serve the React frontend.
 */

import { Router } from 'express';
import type { Pool } from 'mysql2/promise';
import type { AppDB } from '../db/app-db';
import { getVCPosts, getPostMeta, getPostLanguage, getTranslationPairId, saveConvertedContent } from '../db/wp-queries';
import { tokenize, buildAST } from '../parser';
import { fingerprint, fingerprintReadable } from '../fingerprint';
import { convertToGutenberg } from '../converter';

export interface RouteContext {
  appDb: AppDB;
  wpPool: Pool;
  wpPrefix: string;
}

export function createRoutes(ctx: RouteContext): Router {
  const router = Router();
  const { appDb, wpPool, wpPrefix } = ctx;

  // Health check
  router.get('/api/health', async (_req, res) => {
    try {
      const stats = appDb.getStats();
      let dbConnected = false;
      try {
        await wpPool.query('SELECT 1');
        dbConnected = true;
      } catch {
        // WP DB not connected
      }
      res.json({ status: 'ok', wordpress: dbConnected, sqlite: true, postCount: stats.total });
    } catch (err) {
      res.status(500).json({ error: String(err) });
    }
  });

  // Stats
  router.get('/api/stats', (_req, res) => {
    try {
      const stats = appDb.getStats();
      res.json(stats);
    } catch (err) {
      res.status(500).json({ error: String(err) });
    }
  });

  // Patterns
  router.get('/api/patterns', (_req, res) => {
    try {
      const patterns = appDb.getAllPatterns();
      res.json(patterns);
    } catch (err) {
      res.status(500).json({ error: String(err) });
    }
  });

  router.patch('/api/patterns/:id', (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const { name } = req.body as { name: string };
      appDb.updatePatternName(id, name);
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ error: String(err) });
    }
  });

  // Batch accept pattern
  router.post('/api/patterns/:id/accept', async (req, res) => {
    try {
      const patternId = parseInt(req.params.id);
      const posts = appDb.getPostsByPattern(patternId).filter((p) => p.status === 'pending');

      for (const post of posts) {
        const content = post.user_edited_content || post.converted_content;
        await saveConvertedContent(wpPool, wpPrefix, post.post_id, content, post.original_content);
        appDb.updatePostStatus(post.post_id, 'accepted');
      }

      res.json({ success: true, accepted: posts.length });
    } catch (err) {
      res.status(500).json({ error: String(err) });
    }
  });

  // Posts
  router.get('/api/posts', (req, res) => {
    try {
      const filters: { status?: string; pattern_id?: number; lang?: string; post_type?: string } = {};
      if (req.query.status) filters.status = String(req.query.status);
      if (req.query.pattern_id) filters.pattern_id = parseInt(String(req.query.pattern_id));
      if (req.query.lang) filters.lang = String(req.query.lang);
      if (req.query.post_type) filters.post_type = String(req.query.post_type);

      const posts = appDb.getPosts(filters);
      res.json(posts);
    } catch (err) {
      res.status(500).json({ error: String(err) });
    }
  });

  router.get('/api/posts/:id', (req, res) => {
    try {
      const postId = parseInt(req.params.id);
      const post = appDb.getPost(postId);
      if (!post) {
        res.status(404).json({ error: 'Post not found' });
        return;
      }

      // Include translation pair info
      const pairPost = post.translation_pair_id ? appDb.getPost(post.translation_pair_id) : null;

      res.json({
        ...post,
        translationPair: pairPost
          ? {
              post_id: pairPost.post_id,
              lang: pairPost.lang,
              status: pairPost.status,
              fingerprint: pairPost.fingerprint,
              sameFingerprint: pairPost.fingerprint === post.fingerprint,
            }
          : null,
      });
    } catch (err) {
      res.status(500).json({ error: String(err) });
    }
  });

  // Accept post
  router.post('/api/posts/:id/accept', async (req, res) => {
    try {
      const postId = parseInt(req.params.id);
      const { content } = req.body as { content?: string };
      const post = appDb.getPost(postId);

      if (!post) {
        res.status(404).json({ error: 'Post not found' });
        return;
      }

      const finalContent = content || post.user_edited_content || post.converted_content;

      // Save to WordPress
      await saveConvertedContent(wpPool, wpPrefix, postId, finalContent, post.original_content);

      // Update local status
      appDb.updatePostStatus(postId, 'accepted');
      if (content) {
        appDb.updatePostContent(postId, content);
      }

      // Auto-sync translation pair if fingerprints match
      let pairAutoSynced = false;
      let pairDifferent = false;
      if (post.translation_pair_id) {
        const pair = appDb.getPost(post.translation_pair_id);
        if (pair && pair.status === 'pending') {
          if (pair.fingerprint === post.fingerprint) {
            const pairContent = pair.user_edited_content || pair.converted_content;
            await saveConvertedContent(wpPool, wpPrefix, pair.post_id, pairContent, pair.original_content);
            appDb.updatePostStatus(pair.post_id, 'accepted');
            pairAutoSynced = true;
          } else {
            pairDifferent = true;
          }
        }
      }

      res.json({ success: true, pairAutoSynced, pairDifferent });
    } catch (err) {
      res.status(500).json({ error: String(err) });
    }
  });

  // Reject post
  router.post('/api/posts/:id/reject', (req, res) => {
    try {
      const postId = parseInt(req.params.id);
      const { note } = req.body as { note?: string };
      appDb.updatePostStatus(postId, 'rejected', note);
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ error: String(err) });
    }
  });

  // Skip post
  router.post('/api/posts/:id/skip', (req, res) => {
    try {
      const postId = parseInt(req.params.id);
      appDb.updatePostStatus(postId, 'skipped');
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ error: String(err) });
    }
  });

  // Update post content (user edits in editor)
  router.patch('/api/posts/:id/content', (req, res) => {
    try {
      const postId = parseInt(req.params.id);
      const { content } = req.body as { content: string };
      appDb.updatePostContent(postId, content);
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ error: String(err) });
    }
  });

  // Settings
  router.get('/api/settings', (_req, res) => {
    try {
      const settings = appDb.getAllSettings();
      res.json(settings);
    } catch (err) {
      res.status(500).json({ error: String(err) });
    }
  });

  router.patch('/api/settings', (req, res) => {
    try {
      const { key, value } = req.body as { key: string; value: string };
      appDb.setSetting(key, value);
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ error: String(err) });
    }
  });

  // Scan WordPress DB and populate SQLite
  router.post('/api/scan', async (_req, res) => {
    try {
      const result = await scanWordPress(appDb, wpPool, wpPrefix);
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: String(err) });
    }
  });

  return router;
}

/**
 * Scan WordPress database for VC posts and populate the app database.
 */
export async function scanWordPress(
  appDb: AppDB,
  wpPool: Pool,
  wpPrefix: string,
): Promise<{ scanned: number; patterns: number }> {
  const posts = await getVCPosts(wpPool, wpPrefix);
  const patternMap = new Map<string, number[]>();

  // Group posts by fingerprint
  for (const post of posts) {
    const ast = buildAST(tokenize(post.post_content));
    const fp = fingerprint(ast);
    if (!patternMap.has(fp)) {
      patternMap.set(fp, []);
    }
    patternMap.get(fp)!.push(post.ID);
  }

  // Upsert patterns
  const patternIds = new Map<string, number>();
  for (const [fp, postIds] of patternMap) {
    const readable = fingerprintReadable(buildAST(tokenize(posts.find((p) => {
      const ast = buildAST(tokenize(p.post_content));
      return fingerprint(ast) === fp;
    })!.post_content)));
    const id = appDb.upsertPattern(fp, postIds.length);
    appDb.updatePatternName(id, readable);
    patternIds.set(fp, id);
  }

  // Process and upsert posts
  for (const post of posts) {
    const ast = buildAST(tokenize(post.post_content));
    const fp = fingerprint(ast);
    const patternId = patternIds.get(fp)!;

    // Get post metadata
    const thumbnailId = await getPostMeta(wpPool, wpPrefix, post.ID, '_thumbnail_id');
    const lang = await getPostLanguage(wpPool, wpPrefix, post.ID);
    const translationPairId = await getTranslationPairId(wpPool, wpPrefix, post.ID);

    // Convert
    const result = convertToGutenberg(ast, {
      thumbnailId: thumbnailId ? parseInt(thumbnailId) : undefined,
    });

    appDb.upsertPost({
      post_id: post.ID,
      post_type: post.post_type,
      lang,
      translation_pair_id: translationPairId,
      pattern_id: patternId,
      fingerprint: fp,
      original_content: post.post_content,
      converted_content: result.blocks,
      flagged_elements: result.flags.length > 0 ? JSON.stringify(result.flags) : null,
    });
  }

  return { scanned: posts.length, patterns: patternMap.size };
}
