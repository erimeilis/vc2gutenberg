import { useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useApi } from '../../hooks/useApi';
import { Filters, type FilterState } from './Filters';
import { PatternGroup } from './PatternGroup';
import './review-queue.css';

interface Pattern {
  id: number;
  fingerprint: string;
  name: string | null;
  post_count: number;
  accepted_count: number;
}

interface Post {
  post_id: number;
  post_type: string;
  lang: string | null;
  status: string;
  pattern_id: number;
}

interface ReviewQueueProps {
  activePostId: number | null;
  onSelectPost: (postId: number) => void;
}

export function ReviewQueue({ activePostId, onSelectPost }: ReviewQueueProps) {
  const { t } = useTranslation('review');
  const [filters, setFilters] = useState<FilterState>({
    status: '',
    lang: '',
    postType: '',
  });

  const { data: patterns, loading: patternsLoading } = useApi<Pattern[]>('/patterns');

  // Build query string for posts
  const queryParts: string[] = [];
  if (filters.status) queryParts.push(`status=${filters.status}`);
  if (filters.lang) queryParts.push(`lang=${filters.lang}`);
  if (filters.postType) queryParts.push(`post_type=${filters.postType}`);
  const queryString = queryParts.length ? `?${queryParts.join('&')}` : '';

  const { data: posts, loading: postsLoading } = useApi<Post[]>(`/posts${queryString}`);

  const loading = patternsLoading || postsLoading;

  // Group posts by pattern
  const postsByPattern = useMemo(() => {
    if (!posts) return new Map<number, Post[]>();
    const map = new Map<number, Post[]>();
    for (const post of posts) {
      const list = map.get(post.pattern_id) || [];
      list.push(post);
      map.set(post.pattern_id, list);
    }
    return map;
  }, [posts]);

  // Filter patterns to only those with matching posts
  const visiblePatterns = useMemo(() => {
    if (!patterns) return [];
    if (!posts) return patterns;
    return patterns.filter((p) => postsByPattern.has(p.id));
  }, [patterns, posts, postsByPattern]);

  if (loading) {
    return <div className="rq-loading">{t('queue.title')}...</div>;
  }

  if (visiblePatterns.length === 0) {
    return <div className="rq-empty">{t('queue.noPosts')}</div>;
  }

  return (
    <div className="review-queue">
      <Filters filters={filters} onChange={setFilters} />

      <div className="rq-list">
        {visiblePatterns.map((pattern) => (
          <PatternGroup
            key={pattern.id}
            patternId={pattern.id}
            fingerprint={pattern.fingerprint}
            name={pattern.name}
            postCount={pattern.post_count}
            acceptedCount={pattern.accepted_count}
            posts={postsByPattern.get(pattern.id) || []}
            activePostId={activePostId}
            onSelectPost={onSelectPost}
          />
        ))}
      </div>
    </div>
  );
}
