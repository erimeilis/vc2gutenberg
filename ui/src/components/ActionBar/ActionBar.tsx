import { useState, useCallback, useEffect, type RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import { postApi, dispatchStatsChanged } from '../../hooks/useApi';
import { Button } from '../Button';
import { AcceptDialog } from './AcceptDialog';
import { RejectDialog } from './RejectDialog';
import { PatternAcceptDialog } from './PatternAcceptDialog';
import type { RecipeReviewState } from './PatternAcceptDialog';
import './action-bar.css';

interface PostDetail {
  post_id: number;
  post_type: string;
  lang: string | null;
  status: string;
  pattern_id: number;
  original_content: string;
  converted_content: string;
  user_edited_content: string | null;
  flagged_elements: string | null;
  translationPair: {
    post_id: number;
    lang: string | null;
    status: string;
    sameFingerprint: boolean;
  } | null;
}

interface ActionBarProps {
  post: PostDetail | null;
  getContentRef: RefObject<(() => string) | null>;
  onAction: (actedPostId?: number) => void;
  onNavigate: (direction: 'prev' | 'next') => void;
  recipeMode: RecipeReviewState | null;
  onRecipeReview: (state: RecipeReviewState) => void;
  onRecipeApplyAll: () => void;
  onRecipeAcceptNext: () => void;
}

export function ActionBar({
  post,
  getContentRef,
  onAction,
  onNavigate,
  recipeMode,
  onRecipeReview,
  onRecipeApplyAll,
  onRecipeAcceptNext,
}: ActionBarProps) {
  const { t } = useTranslation('review');
  const [loading, setLoading] = useState<string | null>(null);
  const [showAcceptDialog, setShowAcceptDialog] = useState(false);
  const [showRejectDialog, setShowRejectDialog] = useState(false);
  const [showPatternDialog, setShowPatternDialog] = useState(false);
  const [pairMessage, setPairMessage] = useState<string | null>(null);

  // Reset dialog states when the post changes (e.g. user selects another post)
  useEffect(() => {
    setShowAcceptDialog(false);
    setShowRejectDialog(false);
    setShowPatternDialog(false);
    setPairMessage(null);
  }, [post?.post_id]);

  const handleAccept = useCallback(async () => {
    const getContent = getContentRef.current;
    if (!post || !getContent) return;
    setLoading('accept');
    try {
      const content = getContent();
      const result = await postApi<{ pairAutoSynced?: boolean; pairDifferent?: boolean }>(
        `/posts/${post.post_id}/accept`,
        { content },
      );
      if (result.pairAutoSynced) {
        setPairMessage(t('pair.autoSynced'));
      } else if (result.pairDifferent) {
        setPairMessage(t('pair.different'));
      }
      onAction(post.post_id);
      dispatchStatsChanged();
    } catch (err) {
      console.error('[ActionBar] Accept failed:', err);
    } finally {
      setLoading(null);
    }
  }, [post, getContentRef, onAction, t]);

  const handleReject = useCallback(async (note?: string) => {
    if (!post) return;
    setLoading('reject');
    try {
      await postApi(`/posts/${post.post_id}/reject`, { note });
      onAction(post.post_id);
      dispatchStatsChanged();
    } catch (err) {
      console.error('[ActionBar] Reject failed:', err);
    } finally {
      setLoading(null);
      setShowRejectDialog(false);
    }
  }, [post, onAction]);

  const handleSkip = useCallback(async () => {
    if (!post) return;
    setLoading('skip');
    try {
      await postApi(`/posts/${post.post_id}/skip`);
      onAction(post.post_id);
      dispatchStatsChanged();
    } catch (err) {
      console.error('[ActionBar] Skip failed:', err);
    } finally {
      setLoading(null);
    }
  }, [post, onAction]);

  const handleApplyAll = useCallback(async () => {
    if (!recipeMode) return;
    setLoading('applyAll');
    try {
      await postApi(`/patterns/${recipeMode.patternId}/apply-recipe-all`);
      onRecipeApplyAll();
      dispatchStatsChanged();
    } catch (err) {
      console.error('[ActionBar] Apply all failed:', err);
    } finally {
      setLoading(null);
    }
  }, [recipeMode, onRecipeApplyAll]);

  const handleRecipeAcceptNext = useCallback(async () => {
    const getContent = getContentRef.current;
    if (!recipeMode || !post || !getContent) return;
    setLoading('recipeNext');
    try {
      const editedContent = getContent();
      const res = await postApi<{
        nextPost: { post_id: number; preview_content: string } | null;
        remainingCount: number;
      }>(`/patterns/${recipeMode.patternId}/accept-next`, {
        currentPostId: post.post_id,
        editedContent,
      });

      dispatchStatsChanged();
      if (res.nextPost) {
        onRecipeReview({
          patternId: recipeMode.patternId,
          nextPostId: res.nextPost.post_id,
          previewContent: res.nextPost.preview_content,
          remainingCount: res.remainingCount,
        });
      } else {
        onRecipeApplyAll(); // All done
      }
    } catch (err) {
      console.error('[ActionBar] Recipe accept next failed:', err);
    } finally {
      setLoading(null);
    }
  }, [recipeMode, post, getContentRef, onRecipeReview, onRecipeApplyAll]);

  if (!post) return null;

  // Recipe review mode — show different action buttons
  if (recipeMode) {
    return (
      <div className="action-bar">
        <div className="action-bar__recipe-info">
          Recipe review &mdash; {recipeMode.remainingCount} remaining
        </div>

        <div className="action-bar__actions">
          <Button
            variant="primary"
            loading={loading === 'recipeNext'}
            loadingText={t('dialog.saving')}
            onClick={handleRecipeAcceptNext}
          >
            Accept & Show Next
          </Button>

          <Button
            variant="success"
            loading={loading === 'applyAll'}
            loadingText={t('dialog.saving')}
            onClick={handleApplyAll}
          >
            Apply to All Remaining ({recipeMode.remainingCount})
          </Button>
        </div>

        <div />
      </div>
    );
  }

  return (
    <>
      <div className="action-bar">
        <div className="action-bar__nav">
          <Button onClick={() => onNavigate('prev')}>
            &larr; {t('actions.prev')}
          </Button>
          <Button onClick={() => onNavigate('next')}>
            {t('actions.next')} &rarr;
          </Button>
        </div>

        <div className="action-bar__actions">
          <Button
            loading={loading === 'skip'}
            loadingText={t('dialog.saving')}
            onClick={handleSkip}
          >
            {t('actions.skip')}
          </Button>

          <Button
            variant="danger"
            disabled={!!loading}
            onClick={() => setShowRejectDialog(true)}
          >
            {t('actions.reject')}
          </Button>

          <Button
            variant="primary"
            disabled={!!loading}
            onClick={() => setShowPatternDialog(true)}
          >
            {t('actions.acceptPattern')}
          </Button>

          <Button
            variant="success"
            disabled={!!loading}
            onClick={() => setShowAcceptDialog(true)}
          >
            {t('actions.accept')}
          </Button>
        </div>

        <div className="action-bar__end">
          {pairMessage && (
            <div className="action-bar__pair-msg">
              {pairMessage}
              <Button variant="ghost" size="sm" onClick={() => setPairMessage(null)}>
                &times;
              </Button>
            </div>
          )}

          {post.translationPair && (
            <div className="action-bar__pair-info">
              {t('pair.label')}: {post.translationPair.lang?.toUpperCase()} &mdash;{' '}
              {post.translationPair.sameFingerprint
                ? t('pair.sameStructure')
                : t('pair.differentStructure')}
            </div>
          )}
        </div>
      </div>

      {showAcceptDialog && (
        <AcceptDialog
          post={post}
          loading={loading === 'accept'}
          onConfirm={handleAccept}
          onCancel={() => setShowAcceptDialog(false)}
        />
      )}

      {showRejectDialog && (
        <RejectDialog
          loading={loading === 'reject'}
          onConfirm={handleReject}
          onCancel={() => setShowRejectDialog(false)}
        />
      )}

      {showPatternDialog && (
        <PatternAcceptDialog
          post={post}
          getContent={getContentRef.current}
          onDone={() => {
            setShowPatternDialog(false);
            onAction();
          }}
          onCancel={() => setShowPatternDialog(false)}
          onRecipeReview={(state) => {
            setShowPatternDialog(false);
            onRecipeReview(state);
          }}
        />
      )}
    </>
  );
}
