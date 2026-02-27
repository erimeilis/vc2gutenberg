import { useState, useCallback, useRef } from 'react';
import { Routes, Route, Navigate, useParams, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Layout } from './components/Layout/Layout';
import { ReviewQueue } from './components/ReviewQueue/ReviewQueue';
import { SourcePreview } from './components/SourcePreview/SourcePreview';
import { GutenbergEditor } from './components/GutenbergEditor/GutenbergEditor';
import { ActionBar } from './components/ActionBar/ActionBar';
import { Settings } from './components/Settings/Settings';
import type { RecipeReviewState } from './components/ActionBar/PatternAcceptDialog';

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

function ReviewMain({
  postId,
  getContentRef,
  onPostLoaded,
  recipePreviewContent,
}: {
  postId: number;
  getContentRef: React.MutableRefObject<(() => string) | null>;
  onPostLoaded: (post: PostDetail) => void;
  recipePreviewContent: string | null;
}) {
  const [editorContent, setEditorContent] = useState('');

  const handleContentReady = useCallback((content: string, post: PostDetail) => {
    // In recipe mode, use the preview content instead of the fetched content
    setEditorContent(recipePreviewContent || content);
    onPostLoaded(post);
  }, [onPostLoaded, recipePreviewContent]);

  const handleGetContent = useCallback((getter: () => string) => {
    getContentRef.current = getter;
  }, [getContentRef]);

  return (
    <div className="split-view">
      <div className="split-panel">
        <SourcePreview postId={postId} onContentReady={handleContentReady} />
      </div>
      <div className="split-divider" />
      <div className="split-panel split-panel--editor">
        {editorContent ? (
          <GutenbergEditor
            initialContent={editorContent}
            onGetContent={handleGetContent}
          />
        ) : (
          <div className="spinner">Loading editor…</div>
        )}
      </div>
    </div>
  );
}

function EmptyState() {
  const { t } = useTranslation('common');
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%' }}>
      <p className="text-muted">{t('status.noData')}</p>
    </div>
  );
}

function ReviewPage() {
  const { postId: postIdParam } = useParams<{ postId: string }>();
  const navigate = useNavigate();

  const activePostId = postIdParam ? Number(postIdParam) : null;

  const [activePost, setActivePost] = useState<PostDetail | null>(null);
  const [recipeMode, setRecipeMode] = useState<RecipeReviewState | null>(null);
  const getContentRef = useRef<(() => string) | null>(null);
  const refetchQueueRef = useRef<(() => void) | null>(null);
  const queuePostsRef = useRef<Array<{ post_id: number; status: string; pattern_id: number }>>([]);

  const handlePostLoaded = useCallback((post: PostDetail) => {
    setActivePost(post);
  }, []);

  const handleSelectPost = useCallback((id: number) => {
    setRecipeMode(null); // Exit recipe mode when manually selecting
    navigate(`/review/${id}`);
  }, [navigate]);

  const handleRefetchReady = useCallback((refetch: () => void) => {
    refetchQueueRef.current = refetch;
  }, []);

  const handleQueuePostsReady = useCallback((posts: Array<{ post_id: number; status: string; pattern_id: number }>) => {
    queuePostsRef.current = posts;
  }, []);

  const handleAction = useCallback((actedPostId?: number) => {
    setActivePost(null);
    getContentRef.current = null;
    setRecipeMode(null);

    // Find next pending post in the same pattern
    if (actedPostId && activePost) {
      const patternId = activePost.pattern_id;
      const siblings = queuePostsRef.current
        .filter((p) => p.pattern_id === patternId && p.status === 'pending' && p.post_id !== actedPostId);
      if (siblings.length > 0) {
        navigate(`/review/${siblings[0].post_id}`);
        refetchQueueRef.current?.();
        return;
      }
    }

    // Pattern accept (no actedPostId): find next pattern's first pending post
    if (!actedPostId && activePost) {
      const currentPatternId = activePost.pattern_id;
      const nextPending = queuePostsRef.current.find(
        (p) => p.pattern_id !== currentPatternId && p.status === 'pending',
      );
      if (nextPending) {
        navigate(`/review/${nextPending.post_id}`);
        refetchQueueRef.current?.();
        return;
      }
    }

    navigate('/review');
    refetchQueueRef.current?.();
  }, [navigate, activePost]);

  const handleNavigate = useCallback((direction: 'prev' | 'next') => {
    window.dispatchEvent(new CustomEvent('vc2gut:navigate', { detail: { direction } }));
  }, []);

  const handleRecipeReview = useCallback((state: RecipeReviewState) => {
    setRecipeMode(state);
    setActivePost(null);
    getContentRef.current = null;
    navigate(`/review/${state.nextPostId}`);
  }, [navigate]);

  const handleRecipeApplyAll = useCallback(() => {
    const currentPatternId = activePost?.pattern_id;
    setRecipeMode(null);
    setActivePost(null);
    getContentRef.current = null;

    // Find next pattern's first pending post
    if (currentPatternId) {
      const nextPending = queuePostsRef.current.find(
        (p) => p.pattern_id !== currentPatternId && p.status === 'pending',
      );
      if (nextPending) {
        navigate(`/review/${nextPending.post_id}`);
        refetchQueueRef.current?.();
        return;
      }
    }

    navigate('/review');
    refetchQueueRef.current?.();
  }, [navigate, activePost]);

  const handleRecipeAcceptNext = useCallback(() => {
    // This is handled by the ActionBar directly via onRecipeReview
  }, []);

  return (
    <Layout
      sidebar={
        <ReviewQueue
          activePostId={activePostId}
          onSelectPost={handleSelectPost}
          onRefetchReady={handleRefetchReady}
          onPostsReady={handleQueuePostsReady}
        />
      }
      main={
        <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
          <div style={{ flex: 1, overflow: 'hidden' }}>
            {activePostId ? (
              <ReviewMain
                key={`${activePostId}-${recipeMode ? 'recipe' : 'normal'}`}
                postId={activePostId}
                getContentRef={getContentRef}
                onPostLoaded={handlePostLoaded}
                recipePreviewContent={recipeMode?.nextPostId === activePostId ? recipeMode.previewContent : null}
              />
            ) : (
              <EmptyState />
            )}
          </div>
          <ActionBar
            post={activePost}
            getContentRef={getContentRef}
            onAction={handleAction}
            onNavigate={handleNavigate}
            recipeMode={recipeMode}
            onRecipeReview={handleRecipeReview}
            onRecipeApplyAll={handleRecipeApplyAll}
            onRecipeAcceptNext={handleRecipeAcceptNext}
          />
        </div>
      }
    />
  );
}

function SettingsPage() {
  return (
    <Layout
      sidebar={null}
      main={<Settings />}
    />
  );
}

export function App() {
  return (
    <Routes>
      <Route path="/review/:postId?" element={<ReviewPage />} />
      <Route path="/settings" element={<SettingsPage />} />
      <Route path="*" element={<Navigate to="/review" replace />} />
    </Routes>
  );
}
