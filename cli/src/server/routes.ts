/**
 * Express API routes for VC2Gut.
 *
 * All endpoints are prefixed with /api and serve the React frontend.
 */

import { Router } from 'express';
import type { Pool } from 'mysql2/promise';
import type { AppDB } from '../db/app-db';
import { getVCPosts, getPostMeta, getPostLanguage, getTranslationPairId, saveConvertedContent, getAttachmentUrls, getPostLinks, getBulkPostMeta, getBulkPostLanguages, getBulkTranslationPairIds, getLinkedFaqs, isFaqEnabled, getBulkFaqCounts, getSiteUrl } from '../db/wp-queries';
import { tokenize, buildAST } from '../parser';
import { fingerprint, fingerprintReadable } from '../fingerprint';
import { convertToGutenberg, extractImageIds, extractGridPostIds } from '../converter';
import { computeRecipe, applyRecipe } from '../converter/recipe';
import type { BlockRecipe } from '../converter/recipe';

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
      let siteUrl: string | null = process.env.WP_SITE_URL || null;
      try {
        await wpPool.query('SELECT 1');
        dbConnected = true;
        // Fetch site URL from WP options if not set in env
        if (!siteUrl) {
          siteUrl = await getSiteUrl(wpPool, wpPrefix);
        }
      } catch {
        // WP DB not connected
      }
      res.json({ status: 'ok', wordpress: dbConnected, sqlite: true, postCount: stats.total, siteUrl });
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

  // Preview what pattern accept will do
  router.get('/api/patterns/:id/preview', (req, res) => {
    try {
      const patternId = parseInt(req.params.id);
      const pattern = appDb.getPatternById(patternId);
      const posts = appDb.getPostsByPattern(patternId);
      const pending = posts.filter((p) => p.status === 'pending');
      res.json({
        pattern_id: patternId,
        total: posts.length,
        pending: pending.length,
        accepted: posts.filter((p) => p.status === 'accepted').length,
        rejected: posts.filter((p) => p.status === 'rejected').length,
        skipped: posts.filter((p) => p.status === 'skipped').length,
        hasRecipe: !!pattern?.block_recipe,
        pendingPosts: pending.map((p) => ({
          post_id: p.post_id,
          post_type: p.post_type,
          lang: p.lang,
        })),
      });
    } catch (err) {
      res.status(500).json({ error: String(err) });
    }
  });

  // Batch accept pattern
  router.post('/api/patterns/:id/accept', async (req, res) => {
    try {
      const patternId = parseInt(req.params.id);
      const posts = appDb.getPostsByPattern(patternId).filter((p) => p.status === 'pending');

      // Collect all image and grid post IDs upfront for batch queries
      const allImageIds = new Set<number>();
      const allGridPostIds = new Set<number>();
      const astMap = new Map<number, ReturnType<typeof buildAST>>();
      for (const post of posts) {
        if (!post.user_edited_content && post.original_content) {
          const ast = buildAST(tokenize(post.original_content));
          astMap.set(post.post_id, ast);
          for (const id of extractImageIds(ast)) allImageIds.add(id);
          for (const id of extractGridPostIds(ast)) allGridPostIds.add(id);
        }
      }
      const [allAttachmentUrls, allPostLinks] = await Promise.all([
        allImageIds.size > 0
          ? getAttachmentUrls(wpPool, wpPrefix, [...allImageIds])
          : Promise.resolve(new Map<number, string>()),
        allGridPostIds.size > 0
          ? getPostLinks(wpPool, wpPrefix, [...allGridPostIds])
          : Promise.resolve(new Map<number, { title: string; url: string }>()),
      ]);

      // Prepare content for all posts (sync), then save to WP in parallel
      const saveOps: Promise<void>[] = [];
      for (const post of posts) {
        let content = post.user_edited_content;
        if (!content && astMap.has(post.post_id)) {
          content = convertToGutenberg(astMap.get(post.post_id)!, { attachmentUrls: allAttachmentUrls, postLinks: allPostLinks }).blocks;
        }
        content = content || post.converted_content;
        saveOps.push(
          saveConvertedContent(wpPool, wpPrefix, post.post_id, content, post.original_content)
            .then(() => { appDb.updatePostStatus(post.post_id, 'accepted'); }),
        );
      }
      await Promise.all(saveOps);

      res.json({ success: true, accepted: posts.length });
    } catch (err) {
      res.status(500).json({ error: String(err) });
    }
  });

  // Accept current post with recipe, preview next
  router.post('/api/patterns/:id/accept-with-recipe', async (req, res) => {
    try {
      const patternId = parseInt(req.params.id);
      const { currentPostId, editedContent } = req.body as { currentPostId: number; editedContent: string };

      const currentPost = appDb.getPost(currentPostId);
      if (!currentPost) {
        res.status(404).json({ error: 'Post not found' });
        return;
      }

      // Compute recipe from auto-converted content vs user-edited content
      const originalConverted = currentPost.converted_content;
      const recipe = computeRecipe(originalConverted, editedContent);

      // Store recipe on pattern (even if null — clears previous recipe)
      appDb.updatePatternRecipe(patternId, recipe ? JSON.stringify(recipe) : null);

      // Accept current post: save edited content to WP
      await saveConvertedContent(wpPool, wpPrefix, currentPostId, editedContent, currentPost.original_content);
      appDb.updatePostStatus(currentPostId, 'accepted');
      appDb.updatePostContent(currentPostId, editedContent);

      // Auto-sync translation pair
      if (currentPost.translation_pair_id) {
        const pair = appDb.getPost(currentPost.translation_pair_id);
        if (pair && pair.status === 'pending' && pair.fingerprint === currentPost.fingerprint) {
          let pairContent = pair.user_edited_content || pair.converted_content;
          if (recipe && pairContent) {
            pairContent = applyRecipe(pairContent, recipe);
          }
          if (pairContent) {
            await saveConvertedContent(wpPool, wpPrefix, pair.post_id, pairContent, pair.original_content);
            appDb.updatePostStatus(pair.post_id, 'accepted');
          }
        }
      }

      // Find next pending post with same pattern
      const nextPost = appDb.getNextPendingPost(patternId, currentPostId);
      let nextPostPreview: { post_id: number; preview_content: string } | null = null;

      if (nextPost && recipe) {
        // Ensure next post has converted content
        let nextConverted = nextPost.converted_content;
        if (!nextConverted && nextPost.original_content) {
          const ast = buildAST(tokenize(nextPost.original_content));
          const imageIds = extractImageIds(ast);
          const gridPostIds = extractGridPostIds(ast);
          const [attachmentUrls, postLinks] = await Promise.all([
            imageIds.length > 0
              ? getAttachmentUrls(wpPool, wpPrefix, imageIds)
              : Promise.resolve(new Map<number, string>()),
            gridPostIds.length > 0
              ? getPostLinks(wpPool, wpPrefix, gridPostIds)
              : Promise.resolve(new Map<number, { title: string; url: string }>()),
          ]);
          nextConverted = convertToGutenberg(ast, { attachmentUrls, postLinks }).blocks;
          appDb.updatePostConversion(nextPost.post_id, nextConverted, null);
        }
        if (nextConverted) {
          const previewContent = applyRecipe(nextConverted, recipe);
          nextPostPreview = { post_id: nextPost.post_id, preview_content: previewContent };
        }
      } else if (nextPost) {
        // No recipe (no structural changes), just show auto-converted
        nextPostPreview = {
          post_id: nextPost.post_id,
          preview_content: nextPost.user_edited_content || nextPost.converted_content,
        };
      }

      const remainingCount = appDb.countPendingPosts(patternId);

      res.json({
        recipe: recipe ?? null,
        nextPost: nextPostPreview,
        remainingCount,
      });
    } catch (err) {
      res.status(500).json({ error: String(err) });
    }
  });

  // Bulk-apply stored recipe to all remaining pending posts
  router.post('/api/patterns/:id/apply-recipe-all', async (req, res) => {
    try {
      const patternId = parseInt(req.params.id);
      const pattern = appDb.getPatternById(patternId);
      if (!pattern) {
        res.status(404).json({ error: 'Pattern not found' });
        return;
      }

      const recipe: BlockRecipe | null = pattern.block_recipe
        ? JSON.parse(pattern.block_recipe)
        : null;

      const posts = appDb.getPostsByPattern(patternId).filter((p) => p.status === 'pending');

      // Collect all image and grid post IDs for batch resolution
      const allImageIds = new Set<number>();
      const allGridPostIds = new Set<number>();
      const astMap = new Map<number, ReturnType<typeof buildAST>>();
      for (const post of posts) {
        if (!post.converted_content && !post.user_edited_content && post.original_content) {
          const ast = buildAST(tokenize(post.original_content));
          astMap.set(post.post_id, ast);
          for (const id of extractImageIds(ast)) allImageIds.add(id);
          for (const id of extractGridPostIds(ast)) allGridPostIds.add(id);
        }
      }
      const [allAttachmentUrls, allPostLinks] = await Promise.all([
        allImageIds.size > 0
          ? getAttachmentUrls(wpPool, wpPrefix, [...allImageIds])
          : Promise.resolve(new Map<number, string>()),
        allGridPostIds.size > 0
          ? getPostLinks(wpPool, wpPrefix, [...allGridPostIds])
          : Promise.resolve(new Map<number, { title: string; url: string }>()),
      ]);

      const saveOps: Promise<void>[] = [];
      for (const post of posts) {
        let content = post.user_edited_content;
        if (!content && astMap.has(post.post_id)) {
          content = convertToGutenberg(astMap.get(post.post_id)!, { attachmentUrls: allAttachmentUrls, postLinks: allPostLinks }).blocks;
        }
        content = content || post.converted_content;

        // Apply recipe if available
        if (recipe && content) {
          content = applyRecipe(content, recipe);
        }

        saveOps.push(
          saveConvertedContent(wpPool, wpPrefix, post.post_id, content, post.original_content)
            .then(() => { appDb.updatePostStatus(post.post_id, 'accepted'); }),
        );
      }
      await Promise.all(saveOps);

      res.json({ success: true, applied: posts.length });
    } catch (err) {
      res.status(500).json({ error: String(err) });
    }
  });

  // Accept single post in recipe review mode (save + advance to next)
  router.post('/api/patterns/:id/accept-next', async (req, res) => {
    try {
      const patternId = parseInt(req.params.id);
      const { currentPostId, editedContent } = req.body as { currentPostId: number; editedContent: string };

      const currentPost = appDb.getPost(currentPostId);
      if (!currentPost) {
        res.status(404).json({ error: 'Post not found' });
        return;
      }

      // Save current post
      await saveConvertedContent(wpPool, wpPrefix, currentPostId, editedContent, currentPost.original_content);
      appDb.updatePostStatus(currentPostId, 'accepted');
      appDb.updatePostContent(currentPostId, editedContent);

      // Auto-sync translation pair
      if (currentPost.translation_pair_id) {
        const pair = appDb.getPost(currentPost.translation_pair_id);
        if (pair && pair.status === 'pending' && pair.fingerprint === currentPost.fingerprint) {
          const pairContent = pair.user_edited_content || pair.converted_content;
          if (pairContent) {
            await saveConvertedContent(wpPool, wpPrefix, pair.post_id, pairContent, pair.original_content);
            appDb.updatePostStatus(pair.post_id, 'accepted');
          }
        }
      }

      // Get stored recipe and find next post
      const pattern = appDb.getPatternById(patternId);
      const recipe: BlockRecipe | null = pattern?.block_recipe
        ? JSON.parse(pattern.block_recipe)
        : null;

      const nextPost = appDb.getNextPendingPost(patternId, currentPostId);
      let nextPostPreview: { post_id: number; preview_content: string } | null = null;

      if (nextPost) {
        let nextConverted = nextPost.converted_content;
        if (!nextConverted && nextPost.original_content) {
          const ast = buildAST(tokenize(nextPost.original_content));
          const imageIds = extractImageIds(ast);
          const gridPostIds = extractGridPostIds(ast);
          const [attachmentUrls, postLinks] = await Promise.all([
            imageIds.length > 0
              ? getAttachmentUrls(wpPool, wpPrefix, imageIds)
              : Promise.resolve(new Map<number, string>()),
            gridPostIds.length > 0
              ? getPostLinks(wpPool, wpPrefix, gridPostIds)
              : Promise.resolve(new Map<number, { title: string; url: string }>()),
          ]);
          nextConverted = convertToGutenberg(ast, { attachmentUrls, postLinks }).blocks;
          appDb.updatePostConversion(nextPost.post_id, nextConverted, null);
        }
        if (nextConverted && recipe) {
          nextPostPreview = { post_id: nextPost.post_id, preview_content: applyRecipe(nextConverted, recipe) };
        } else {
          nextPostPreview = {
            post_id: nextPost.post_id,
            preview_content: nextPost.user_edited_content || nextConverted || '',
          };
        }
      }

      const remainingCount = appDb.countPendingPosts(patternId);

      res.json({
        nextPost: nextPostPreview,
        remainingCount,
      });
    } catch (err) {
      res.status(500).json({ error: String(err) });
    }
  });

  // Posts
  router.get('/api/posts', (req, res) => {
    try {
      const filters: { status?: string; pattern_id?: number; lang?: string; post_type?: string; search?: string; flagType?: string } = {};
      if (req.query.status) filters.status = String(req.query.status);
      if (req.query.pattern_id) filters.pattern_id = parseInt(String(req.query.pattern_id));
      if (req.query.lang) filters.lang = String(req.query.lang);
      if (req.query.post_type) filters.post_type = String(req.query.post_type);
      if (req.query.search) filters.search = String(req.query.search);
      if (req.query.flag_type) filters.flagType = String(req.query.flag_type);

      const posts = appDb.getPosts(filters);
      res.json(posts);
    } catch (err) {
      res.status(500).json({ error: String(err) });
    }
  });

  router.get('/api/posts/:id', async (req, res) => {
    try {
      const postId = parseInt(req.params.id);
      const post = appDb.getPost(postId);
      if (!post) {
        res.status(404).json({ error: 'Post not found' });
        return;
      }

      // Lazy conversion: convert on first view, cache in DB for subsequent views.
      // Also re-convert if cached content has unresolved images (src="").
      let convertedContent = post.converted_content;
      const needsConversion = !convertedContent
        || (convertedContent.includes('src=""') && !post.user_edited_content);

      if (needsConversion && !post.user_edited_content && post.original_content) {
        const ast = buildAST(tokenize(post.original_content));

        // Resolve image URLs and grid post links from WordPress
        const imageIds = extractImageIds(ast);
        const gridPostIds = extractGridPostIds(ast);
        const [attachmentUrls, postLinks, thumbnailId] = await Promise.all([
          imageIds.length > 0
            ? getAttachmentUrls(wpPool, wpPrefix, imageIds)
            : Promise.resolve(new Map<number, string>()),
          gridPostIds.length > 0
            ? getPostLinks(wpPool, wpPrefix, gridPostIds)
            : Promise.resolve(new Map<number, { title: string; url: string }>()),
          getPostMeta(wpPool, wpPrefix, postId, '_thumbnail_id'),
        ]);

        const result = convertToGutenberg(ast, {
          thumbnailId: thumbnailId ? parseInt(thumbnailId) : undefined,
          attachmentUrls,
          postLinks,
        });
        convertedContent = result.blocks;
        appDb.updatePostConversion(postId, convertedContent, result.flags.length > 0 ? JSON.stringify(result.flags) : null);
      }

      // Include translation pair info
      const pairPost = post.translation_pair_id ? appDb.getPost(post.translation_pair_id) : null;

      // Get linked FAQs for this post (from RedTimber ACF fields)
      const [linkedFaqs, faqEnabled] = await Promise.all([
        getLinkedFaqs(wpPool, wpPrefix, postId),
        isFaqEnabled(wpPool, wpPrefix, postId),
      ]);

      res.json({
        ...post,
        converted_content: convertedContent,
        translationPair: pairPost
          ? {
              post_id: pairPost.post_id,
              lang: pairPost.lang,
              status: pairPost.status,
              fingerprint: pairPost.fingerprint,
              sameFingerprint: pairPost.fingerprint === post.fingerprint,
            }
          : null,
        linkedFaqs: linkedFaqs.length > 0 ? linkedFaqs : null,
        faqEnabled,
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

      // UI sends editor content; fallback to fresh conversion
      let finalContent = content || post.user_edited_content;
      if (!finalContent && post.original_content) {
        const ast = buildAST(tokenize(post.original_content));
        const imageIds = extractImageIds(ast);
        const gridPostIds = extractGridPostIds(ast);
        const [attachmentUrls, postLinks] = await Promise.all([
          imageIds.length > 0
            ? getAttachmentUrls(wpPool, wpPrefix, imageIds)
            : Promise.resolve(new Map<number, string>()),
          gridPostIds.length > 0
            ? getPostLinks(wpPool, wpPrefix, gridPostIds)
            : Promise.resolve(new Map<number, { title: string; url: string }>()),
        ]);
        finalContent = convertToGutenberg(ast, { attachmentUrls, postLinks }).blocks;
      }
      finalContent = finalContent || post.converted_content;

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
            let pairContent = pair.user_edited_content;
            if (!pairContent && pair.original_content) {
              const pairAst = buildAST(tokenize(pair.original_content));
              const pairImageIds = extractImageIds(pairAst);
              const pairGridPostIds = extractGridPostIds(pairAst);
              const [pairAttachmentUrls, pairPostLinks] = await Promise.all([
                pairImageIds.length > 0
                  ? getAttachmentUrls(wpPool, wpPrefix, pairImageIds)
                  : Promise.resolve(new Map<number, string>()),
                pairGridPostIds.length > 0
                  ? getPostLinks(wpPool, wpPrefix, pairGridPostIds)
                  : Promise.resolve(new Map<number, { title: string; url: string }>()),
              ]);
              pairContent = convertToGutenberg(pairAst, { attachmentUrls: pairAttachmentUrls, postLinks: pairPostLinks }).blocks;
            }
            pairContent = pairContent || pair.converted_content;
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

  // Clear cached conversions (forces lazy re-conversion on next view)
  router.post('/api/reconvert', (_req, res) => {
    try {
      const cleared = appDb.clearAllConversions();
      res.json({ success: true, cleared });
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
  const postIds = posts.map((p) => p.ID);

  // Build AST once per post and cache it
  const astCache = new Map<number, ReturnType<typeof buildAST>>();
  const fpCache = new Map<number, string>();
  const patternMap = new Map<string, number[]>();

  for (const post of posts) {
    const ast = buildAST(tokenize(post.post_content));
    astCache.set(post.ID, ast);
    const fp = fingerprint(ast);
    fpCache.set(post.ID, fp);
    if (!patternMap.has(fp)) {
      patternMap.set(fp, []);
    }
    patternMap.get(fp)!.push(post.ID);
  }

  // Upsert patterns (use cached AST for readable name)
  const patternIds = new Map<string, number>();
  for (const [fp, fpPostIds] of patternMap) {
    const representativeAst = astCache.get(fpPostIds[0])!;
    const readable = fingerprintReadable(representativeAst);
    const id = appDb.upsertPattern(fp, fpPostIds.length);
    appDb.updatePatternName(id, readable);
    patternIds.set(fp, id);
  }

  // Batch-fetch all metadata in 4 queries instead of 4×N
  const [thumbnailMap, langMap, pairMap, faqCountMap] = await Promise.all([
    getBulkPostMeta(wpPool, wpPrefix, postIds, '_thumbnail_id'),
    getBulkPostLanguages(wpPool, wpPrefix, postIds),
    getBulkTranslationPairIds(wpPool, wpPrefix, postIds),
    getBulkFaqCounts(wpPool, wpPrefix, postIds),
  ]);

  // Collect all image and grid post IDs across all posts for batch queries
  const allImageIds = new Set<number>();
  const allGridPostIds = new Set<number>();
  for (const post of posts) {
    const ast = astCache.get(post.ID)!;
    for (const id of extractImageIds(ast)) allImageIds.add(id);
    for (const id of extractGridPostIds(ast)) allGridPostIds.add(id);
  }
  const [allAttachmentUrls, allPostLinks] = await Promise.all([
    allImageIds.size > 0
      ? getAttachmentUrls(wpPool, wpPrefix, [...allImageIds])
      : Promise.resolve(new Map<number, string>()),
    allGridPostIds.size > 0
      ? getPostLinks(wpPool, wpPrefix, [...allGridPostIds])
      : Promise.resolve(new Map<number, { title: string; url: string }>()),
  ]);

  // Convert and upsert all posts using cached data
  const upsertInputs: import('../db/app-db').UpsertPostInput[] = [];
  for (const post of posts) {
    const ast = astCache.get(post.ID)!;
    const fp = fpCache.get(post.ID)!;
    const patternId = patternIds.get(fp)!;
    const thumbnailId = thumbnailMap.get(post.ID);

    const result = convertToGutenberg(ast, {
      thumbnailId: thumbnailId ? parseInt(thumbnailId) : undefined,
      attachmentUrls: allAttachmentUrls,
      postLinks: allPostLinks,
    });

    upsertInputs.push({
      post_id: post.ID,
      post_type: post.post_type,
      lang: langMap.get(post.ID) ?? null,
      translation_pair_id: pairMap.get(post.ID) ?? null,
      pattern_id: patternId,
      fingerprint: fp,
      original_content: post.post_content,
      converted_content: result.blocks,
      flagged_elements: result.flags.length > 0 ? JSON.stringify(result.flags) : null,
      faq_count: faqCountMap.get(post.ID) ?? 0,
    });
  }

  // Batch insert all posts in a single transaction
  appDb.batchUpsertPosts(upsertInputs);

  return { scanned: posts.length, patterns: patternMap.size };
}
