import './review-queue.css';

interface PostItemProps {
  postId: number;
  postType: string;
  lang: string | null;
  status: string;
  isActive: boolean;
  onClick: () => void;
}

export function PostItem({ postId, postType, lang, status, isActive, onClick }: PostItemProps) {
  const statusClass =
    status === 'accepted' ? 'badge-success' :
    status === 'rejected' ? 'badge-danger' :
    status === 'skipped' ? 'badge-warning' : '';

  return (
    <button
      className={`rq-post-item ${isActive ? 'rq-post-item--active' : ''}`}
      onClick={onClick}
    >
      <span className="rq-post-id">#{postId}</span>
      <span className="rq-post-type">{postType}</span>
      {lang && <span className="rq-post-lang">{lang}</span>}
      <span className={`badge ${statusClass}`}>{status}</span>
    </button>
  );
}
