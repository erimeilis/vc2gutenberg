import { useState, useMemo, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { useApi } from '../../hooks/useApi';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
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
  faq_count: number;
}

interface ReviewQueueProps {
  activePostId: number | null;
  onSelectPost: (postId: number) => void;
  onRefetchReady?: (refetch: () => void) => void;
  onPostsReady?: (posts: Post[]) => void;
}

export function ReviewQueue({ activePostId, onSelectPost, onRefetchReady, onPostsReady }: ReviewQueueProps) {
  const { t } = useTranslation('review');
  const [searchParams, setSearchParams] = useSearchParams();

  // Initialize filters from URL search params
  const [filters, setFilters] = useState<FilterState>(() => ({
    status: searchParams.get('status') || '',
    lang: searchParams.get('lang') || '',
    postType: searchParams.get('type') || '',
    search: searchParams.get('q') || '',
    flagType: searchParams.get('flag') || '',
  }));

  // Sync filters to URL (but debounce search)
  const syncFiltersToUrl = useCallback((newFilters: FilterState, debouncedSearch: string) => {
    const params = new URLSearchParams();
    if (newFilters.status) params.set('status', newFilters.status);
    if (newFilters.lang) params.set('lang', newFilters.lang);
    if (newFilters.postType) params.set('type', newFilters.postType);
    if (debouncedSearch) params.set('q', debouncedSearch);
    if (newFilters.flagType) params.set('flag', newFilters.flagType);
    setSearchParams(params, { replace: true });
  }, [setSearchParams]);

  // Debounce search to avoid excessive API calls while typing
  const debouncedSearch = useDebouncedValue(filters.search, 300);

  // Sync filters to URL when they change (use debounced search)
  useEffect(() => {
    syncFiltersToUrl(filters, debouncedSearch);
  }, [filters.status, filters.lang, filters.postType, filters.flagType, debouncedSearch, syncFiltersToUrl]);

  const { data: patterns, loading: patternsLoading, refetch: refetchPatterns } = useApi<Pattern[]>('/patterns');

  // Build query string for posts - use debounced search value
  const queryParts: string[] = [];
  if (filters.status) queryParts.push(`status=${filters.status}`);
  if (filters.lang) queryParts.push(`lang=${filters.lang}`);
  if (filters.postType) queryParts.push(`post_type=${filters.postType}`);
  if (debouncedSearch) queryParts.push(`search=${encodeURIComponent(debouncedSearch)}`);
  if (filters.flagType) queryParts.push(`flag_type=${filters.flagType}`);
  const queryString = queryParts.length ? `?${queryParts.join('&')}` : '';

  const { data: posts, loading: postsLoading, refetch: refetchPosts } = useApi<Post[]>(`/posts${queryString}`);

  // Expose refetch to parent so it can refresh queue without remounting
  useEffect(() => {
    if (onRefetchReady) {
      onRefetchReady(() => {
        refetchPatterns();
        refetchPosts();
      });
    }
  }, [onRefetchReady, refetchPatterns, refetchPosts]);

  // Expose posts data to parent for next-post navigation after actions
  useEffect(() => {
    if (onPostsReady && posts) {
      onPostsReady(posts);
    }
  }, [onPostsReady, posts]);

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

  // Check if any filter is active
  const hasActiveFilters = filters.status || filters.lang || filters.postType || debouncedSearch || filters.flagType;

  return (
    <div className="review-queue">
      <Filters filters={filters} onChange={setFilters} />

      {loading ? (
        <div className="rq-loading">{t('status.loading')}</div>
      ) : visiblePatterns.length === 0 ? (
        <div className="rq-empty">
          {hasActiveFilters ? t('queue.noMatches') : t('queue.noPosts')}
        </div>
      ) : (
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
      )}
    </div>
  );
}
