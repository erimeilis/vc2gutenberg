import { useState, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { postApi, patchApi } from '../../hooks/useApi';
import { AcceptDialog } from './AcceptDialog';
import { RejectDialog } from './RejectDialog';
import { PatternAcceptDialog } from './PatternAcceptDialog';
import './action-bar.css';

interface PostDetail {
  post_id: number;
  post_type: string;
  lang: string | null;
  status: string;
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
  getContent: (() => string) | null;
  onAction: () => void;
  onNavigate: (direction: 'prev' | 'next') => void;
}

export function ActionBar({ post, getContent, onAction, onNavigate }: ActionBarProps) {
  const { t } = useTranslation('review');
  const [loading, setLoading] = useState<string | null>(null);
  const [showAcceptDialog, setShowAcceptDialog] = useState(false);
  const [showRejectDialog, setShowRejectDialog] = useState(false);
  const [showPatternDialog, setShowPatternDialog] = useState(false);
  const [pairMessage, setPairMessage] = useState<string | null>(null);

  const handleAccept = useCallback(async () => {
    if (!post || !getContent) return;
    setLoading('accept');
    try {
      const content = getContent();
      await patchApi(`/posts/${post.post_id}/content`, { content });
      const result = await postApi<{ pairAutoSynced?: boolean; pairDifferent?: boolean }>(`/posts/${post.post_id}/accept`);
      if (result.pairAutoSynced) {
        setPairMessage(t('pair.autoSynced'));
      } else if (result.pairDifferent) {
        setPairMessage(t('pair.different'));
      }
      onAction();
    } catch (err) {
      console.error('[ActionBar] Accept failed:', err);
    } finally {
      setLoading(null);
    }
  }, [post, getContent, onAction, t]);

  const handleReject = useCallback(async (note?: string) => {
    if (!post) return;
    setLoading('reject');
    try {
      await postApi(`/posts/${post.post_id}/reject`, { note });
      onAction();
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
      onAction();
    } catch (err) {
      console.error('[ActionBar] Skip failed:', err);
    } finally {
      setLoading(null);
    }
  }, [post, onAction]);

  if (!post) return null;

  return (
    <>
      <div className="action-bar">
        <div className="action-bar__nav">
          <button className="btn" onClick={() => onNavigate('prev')}>
            &larr; {t('actions.prev')}
          </button>
          <button className="btn" onClick={() => onNavigate('next')}>
            {t('actions.next')} &rarr;
          </button>
        </div>

        <div className="action-bar__actions">
          <button
            className="btn"
            onClick={handleSkip}
            disabled={!!loading}
          >
            {t('actions.skip')}
          </button>

          <button
            className="btn btn-danger"
            onClick={() => setShowRejectDialog(true)}
            disabled={!!loading}
          >
            {t('actions.reject')}
          </button>

          <button
            className="btn btn-primary"
            onClick={() => setShowPatternDialog(true)}
            disabled={!!loading}
          >
            {t('actions.acceptPattern')}
          </button>

          <button
            className="btn btn-success"
            onClick={() => setShowAcceptDialog(true)}
            disabled={!!loading}
          >
            {t('actions.accept')}
          </button>
        </div>

        {pairMessage && (
          <div className="action-bar__pair-msg">
            {pairMessage}
            <button className="btn" onClick={() => setPairMessage(null)}>
              &times;
            </button>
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
          onDone={() => {
            setShowPatternDialog(false);
            onAction();
          }}
          onCancel={() => setShowPatternDialog(false)}
        />
      )}
    </>
  );
}
