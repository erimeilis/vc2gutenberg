import { useRef, useEffect } from 'react';
import './review-queue.css';

interface PostItemProps {
  postId: number;
  postType: string;
  lang: string | null;
  status: string;
  faqCount: number;
  isActive: boolean;
  onClick: () => void;
}

export function PostItem({ postId, postType, lang, status, faqCount, isActive, onClick }: PostItemProps) {
  const ref = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (isActive && ref.current) {
      ref.current.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }, [isActive]);

  const statusClass =
    status === 'accepted' ? 'badge-success' :
    status === 'rejected' ? 'badge-danger' :
    status === 'skipped' ? 'badge-warning' : '';

  return (
    <button
      ref={ref}
      className={`rq-post-item ${isActive ? 'rq-post-item--active' : ''}`}
      onClick={onClick}
    >
      <span className="rq-post-id">#{postId}</span>
      <span className="rq-post-type">{postType}</span>
      {lang && <span className="rq-post-lang">{lang}</span>}
      <span className={`badge ${statusClass}`}>{status}</span>
      {faqCount > 0 && <span className="rq-post-faq" title={`${faqCount} linked FAQ(s)`}>📋</span>}
    </button>
  );
}
