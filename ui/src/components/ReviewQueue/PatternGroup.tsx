import { useState } from 'react';
import { PostItem } from './PostItem';
import './review-queue.css';

interface Post {
  post_id: number;
  post_type: string;
  lang: string | null;
  status: string;
}

interface PatternGroupProps {
  patternId: number;
  fingerprint: string;
  name: string | null;
  postCount: number;
  acceptedCount: number;
  posts: Post[];
  activePostId: number | null;
  onSelectPost: (postId: number) => void;
}

export function PatternGroup({
  fingerprint,
  name,
  postCount,
  acceptedCount,
  posts,
  activePostId,
  onSelectPost,
}: PatternGroupProps) {
  const [expanded, setExpanded] = useState(false);
  const label = name || fingerprint.slice(0, 12);

  return (
    <div className="rq-pattern-group">
      <button
        className="rq-pattern-header"
        onClick={() => setExpanded(!expanded)}
      >
        <span className="rq-pattern-arrow">{expanded ? '▾' : '▸'}</span>
        <span className="rq-pattern-name" title={fingerprint}>{label}</span>
        <span className="rq-pattern-counts">
          <span className="text-success">{acceptedCount}</span>/{postCount}
        </span>
      </button>

      {expanded && (
        <div className="rq-pattern-posts">
          {posts.map((post) => (
            <PostItem
              key={post.post_id}
              postId={post.post_id}
              postType={post.post_type}
              lang={post.lang}
              status={post.status}
              isActive={post.post_id === activePostId}
              onClick={() => onSelectPost(post.post_id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
