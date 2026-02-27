import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useApi } from '../../hooks/useApi';
import { useAppConfig } from '../../hooks/useAppConfig';
import { FlaggedOverlay } from './FlaggedOverlay';
import { LinkedFaqsPanel } from './LinkedFaqsPanel';
import './source-preview.css';

interface LinkedFaq {
  id: number;
  title: string;
  answer: string;
  answerShort: string | null;
}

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
  linkedFaqs: LinkedFaq[] | null;
  faqEnabled: boolean;
}

interface SourcePreviewProps {
  postId: number;
  onContentReady?: (content: string, post: PostDetail) => void;
}

export function SourcePreview({ postId, onContentReady }: SourcePreviewProps) {
  const { t } = useTranslation('review');
  const { siteUrl } = useAppConfig();
  const { data: post, loading, error } = useApi<PostDetail>(`/posts/${postId}`);
  const [showFaqs, setShowFaqs] = useState(true);

  // Generate WordPress admin and frontend URLs
  const editUrl = siteUrl ? `${siteUrl}/wp-admin/post.php?post=${postId}&action=edit` : null;
  const viewUrl = siteUrl ? `${siteUrl}/?p=${postId}` : null;

  // Notify parent when data loads (must be in useEffect to avoid setState-during-render)
  const onContentReadyRef = useRef(onContentReady);
  onContentReadyRef.current = onContentReady;

  useEffect(() => {
    if (post && onContentReadyRef.current) {
      onContentReadyRef.current(post.user_edited_content || post.converted_content, post);
    }
  }, [post]);

  const flags = post?.flagged_elements ? JSON.parse(post.flagged_elements) : [];
  const hasFaqs = post?.linkedFaqs && post.linkedFaqs.length > 0;

  if (loading) {
    return <div className="source-preview source-preview--loading"><div className="spinner">{t('source.title')}…</div></div>;
  }

  if (error || !post) {
    return <div className="source-preview source-preview--error">{error || 'Post not found'}</div>;
  }

  return (
    <div className="source-preview">
      <div className="source-header">
        <h3>{t('source.title')}</h3>
        <div className="source-meta">
          <span className="badge">#{post.post_id}</span>
          <span className="badge">{post.post_type}</span>
          {post.lang && <span className="badge">{post.lang}</span>}
          {hasFaqs && (
            <button
              type="button"
              className={`badge badge--clickable ${showFaqs ? 'badge--active' : ''}`}
              onClick={() => setShowFaqs(!showFaqs)}
              title={t('source.toggleFaqs')}
            >
              FAQ ({post.linkedFaqs!.length})
            </button>
          )}
          {editUrl && (
            <a href={editUrl} target="_blank" rel="noopener noreferrer" className="source-link" title={t('source.editInAdmin')}>
              ✏️
            </a>
          )}
          {viewUrl && (
            <a href={viewUrl} target="_blank" rel="noopener noreferrer" className="source-link" title={t('source.viewOnSite')}>
              🔗
            </a>
          )}
        </div>
      </div>

      <FlaggedOverlay flags={flags} />

      {hasFaqs && showFaqs && (
        <LinkedFaqsPanel faqs={post.linkedFaqs!} faqEnabled={post.faqEnabled} />
      )}

      <div className="source-content">
        <pre className="source-code">{post.original_content}</pre>
      </div>
    </div>
  );
}
