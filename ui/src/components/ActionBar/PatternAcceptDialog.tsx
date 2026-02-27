import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useApi, postApi, dispatchStatsChanged } from '../../hooks/useApi';
import { Button } from '../Button';

interface RecipeNextPost {
  post_id: number;
  preview_content: string;
}

export interface RecipeReviewState {
  patternId: number;
  nextPostId: number;
  previewContent: string;
  remainingCount: number;
}

interface PatternAcceptDialogProps {
  post: {
    post_id: number;
    pattern_id: number;
  };
  getContent: (() => string) | null;
  onDone: () => void;
  onCancel: () => void;
  onRecipeReview: (state: RecipeReviewState) => void;
}

interface PatternPreview {
  pattern_id: number;
  total: number;
  pending: number;
  accepted: number;
  rejected: number;
  skipped: number;
  hasRecipe: boolean;
  pendingPosts: { post_id: number; post_type: string; lang: string | null }[];
}

interface AcceptWithRecipeResponse {
  recipe: unknown | null;
  nextPost: RecipeNextPost | null;
  remainingCount: number;
}

export function PatternAcceptDialog({ post, getContent, onDone, onCancel, onRecipeReview }: PatternAcceptDialogProps) {
  const { t } = useTranslation('review');
  const [loading, setLoading] = useState<string | null>(null);
  const [result, setResult] = useState<{ accepted: number } | null>(null);

  const patternId = post.pattern_id;

  const { data: preview } = useApi<PatternPreview>(
    `/patterns/${patternId}/preview`,
  );

  // Simple batch accept (existing flow — no recipe)
  const handleAcceptPattern = async () => {
    if (!patternId) return;
    setLoading('batch');
    try {
      const res = await postApi<{ accepted?: number }>(`/patterns/${patternId}/accept`);
      setResult({ accepted: res.accepted ?? 0 });
      dispatchStatsChanged();
    } catch (err) {
      console.error('[PatternAcceptDialog] Batch accept failed:', err);
    } finally {
      setLoading(null);
    }
  };

  // Recipe flow: accept current post, compute recipe, preview next
  const handleAcceptWithRecipe = async () => {
    if (!patternId || !getContent) return;
    setLoading('recipe');
    try {
      const editedContent = getContent();
      const res = await postApi<AcceptWithRecipeResponse>(
        `/patterns/${patternId}/accept-with-recipe`,
        { currentPostId: post.post_id, editedContent },
      );

      dispatchStatsChanged();
      if (res.nextPost) {
        onRecipeReview({
          patternId,
          nextPostId: res.nextPost.post_id,
          previewContent: res.nextPost.preview_content,
          remainingCount: res.remainingCount,
        });
      } else {
        // No next post — all done
        setResult({ accepted: 1 });
      }
    } catch (err) {
      console.error('[PatternAcceptDialog] Accept with recipe failed:', err);
    } finally {
      setLoading(null);
    }
  };

  if (result) {
    return (
      <div className="dialog-overlay" onClick={onDone}>
        <div className="dialog" onClick={(e) => e.stopPropagation()}>
          <h3>{t('dialog.patternDoneTitle')}</h3>
          <p>{t('dialog.patternDoneMessage', { count: result.accepted })}</p>
          <div className="dialog-actions">
            <Button variant="primary" onClick={onDone}>
              {t('dialog.ok')}
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="dialog-overlay" onClick={onCancel}>
      <div className="dialog" onClick={(e) => e.stopPropagation()}>
        <h3>{t('dialog.patternTitle')}</h3>

        {preview ? (
          <>
            <div className="dialog-stats">
              <div className="dialog-stat">
                <span className="dialog-stat__value">{preview.pending}</span>
                <span className="dialog-stat__label">will be accepted</span>
              </div>
              <div className="dialog-stat">
                <span className="dialog-stat__value">{preview.total}</span>
                <span className="dialog-stat__label">total in pattern</span>
              </div>
              {preview.accepted > 0 && (
                <div className="dialog-stat dialog-stat--muted">
                  <span className="dialog-stat__value">{preview.accepted}</span>
                  <span className="dialog-stat__label">already accepted</span>
                </div>
              )}
            </div>

            {preview.pending === 0 ? (
              <p className="text-muted">No pending posts to accept in this pattern.</p>
            ) : (
              <>
                <div className="dialog-post-list">
                  {preview.pendingPosts.map((p) => (
                    <div key={p.post_id} className="dialog-post-item">
                      <span className="dialog-post-id">#{p.post_id}</span>
                      <span className="dialog-post-type">{p.post_type}</span>
                      {p.lang && <span className="dialog-post-lang">{p.lang.toUpperCase()}</span>}
                    </div>
                  ))}
                </div>

                <p className="text-warning">{t('dialog.patternWarning')}</p>
              </>
            )}
          </>
        ) : (
          <p className="text-muted">{t('status.loading')}</p>
        )}

        <div className="dialog-actions">
          <Button onClick={onCancel} disabled={!!loading}>
            {t('dialog.cancel')}
          </Button>

          {/* Recipe flow: accept current + preview next */}
          {getContent && preview && preview.pending > 1 && (
            <Button
              variant="primary"
              loading={loading === 'recipe'}
              loadingText={t('dialog.saving')}
              onClick={handleAcceptWithRecipe}
            >
              Accept & Preview Next
            </Button>
          )}

          {/* Simple batch accept */}
          <Button
            variant="success"
            loading={loading === 'batch'}
            loadingText={t('dialog.saving')}
            disabled={!preview || preview.pending === 0}
            onClick={handleAcceptPattern}
          >
            {preview?.pending ? `Accept All ${preview.pending}` : t('dialog.confirmPattern')}
          </Button>
        </div>
      </div>
    </div>
  );
}
