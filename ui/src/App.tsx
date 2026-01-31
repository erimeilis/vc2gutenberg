import { useState, useCallback, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Layout } from './components/Layout/Layout';
import { ReviewQueue } from './components/ReviewQueue/ReviewQueue';
import { SourcePreview } from './components/SourcePreview/SourcePreview';
import { GutenbergEditor } from './components/GutenbergEditor/GutenbergEditor';
import { ActionBar } from './components/ActionBar/ActionBar';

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

function ReviewMain({
  postId,
  getContentRef,
  onPostLoaded,
}: {
  postId: number | null;
  getContentRef: React.MutableRefObject<(() => string) | null>;
  onPostLoaded: (post: PostDetail) => void;
}) {
  const { t } = useTranslation('common');
  const [editorContent, setEditorContent] = useState('');

  const handleContentReady = useCallback((content: string, post: PostDetail) => {
    setEditorContent(content);
    onPostLoaded(post);
  }, [onPostLoaded]);

  const handleGetContent = useCallback((getter: () => string) => {
    getContentRef.current = getter;
  }, [getContentRef]);

  if (!postId) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%' }}>
        <p className="text-muted">{t('status.noData')}</p>
      </div>
    );
  }

  return (
    <div className="split-view">
      <div className="split-panel">
        <SourcePreview postId={postId} onContentReady={handleContentReady} />
      </div>
      <div className="split-divider" />
      <div className="split-panel">
        <GutenbergEditor
          key={postId}
          initialContent={editorContent}
          onGetContent={handleGetContent}
        />
      </div>
    </div>
  );
}

function SettingsView() {
  const { t } = useTranslation('settings');
  return (
    <div>
      <h2>{t('title')}</h2>
      <p className="text-muted">Settings will be implemented in Task 15.</p>
    </div>
  );
}

export function App() {
  const [activePostId, setActivePostId] = useState<number | null>(null);
  const [activePost, setActivePost] = useState<PostDetail | null>(null);
  const [queueKey, setQueueKey] = useState(0);
  const getContentRef = useRef<(() => string) | null>(null);

  const handlePostLoaded = useCallback((post: PostDetail) => {
    setActivePost(post);
  }, []);

  const handleAction = useCallback(() => {
    // Refresh the queue after an action
    setQueueKey((k) => k + 1);
    setActivePostId(null);
    setActivePost(null);
    getContentRef.current = null;
  }, []);

  const handleNavigate = useCallback((direction: 'prev' | 'next') => {
    // Navigation handled by queue - emit event
    window.dispatchEvent(new CustomEvent('vc2gut:navigate', { detail: { direction } }));
  }, []);

  return (
    <Layout
      sidebar={
        <ReviewQueue
          key={queueKey}
          activePostId={activePostId}
          onSelectPost={setActivePostId}
        />
      }
      main={
        <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
          <div style={{ flex: 1, overflow: 'hidden' }}>
            <ReviewMain
              postId={activePostId}
              getContentRef={getContentRef}
              onPostLoaded={handlePostLoaded}
            />
          </div>
          <ActionBar
            post={activePost}
            getContent={getContentRef.current}
            onAction={handleAction}
            onNavigate={handleNavigate}
          />
        </div>
      }
      settingsView={<SettingsView />}
    />
  );
}
