import { useTranslation } from 'react-i18next';
import { useApi } from '../../hooks/useApi';
import { FlaggedOverlay } from './FlaggedOverlay';
import './source-preview.css';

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

interface SourcePreviewProps {
  postId: number;
  onContentReady?: (content: string, post: PostDetail) => void;
}

export function SourcePreview({ postId, onContentReady }: SourcePreviewProps) {
  const { t } = useTranslation('review');
  const { data: post, loading, error } = useApi<PostDetail>(`/posts/${postId}`);

  // Notify parent when data loads
  if (post && onContentReady) {
    onContentReady(post.user_edited_content || post.converted_content, post);
  }

  const flags = post?.flagged_elements ? JSON.parse(post.flagged_elements) : [];

  if (loading) {
    return <div className="source-preview source-preview--loading">{t('source.title')}...</div>;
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
        </div>
      </div>

      <FlaggedOverlay flags={flags} />

      <div className="source-content">
        <pre className="source-code">{post.original_content}</pre>
      </div>
    </div>
  );
}
