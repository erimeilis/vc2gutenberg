import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Layout } from './components/Layout/Layout';
import { ReviewQueue } from './components/ReviewQueue/ReviewQueue';
import { SourcePreview } from './components/SourcePreview/SourcePreview';

function ReviewMain({ postId }: { postId: number | null }) {
  const { t } = useTranslation('common');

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
        <SourcePreview postId={postId} />
      </div>
      <div className="split-divider" />
      <div className="split-panel">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%' }}>
          <p className="text-muted">Gutenberg editor coming in Task 13</p>
        </div>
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

  return (
    <Layout
      sidebar={
        <ReviewQueue
          activePostId={activePostId}
          onSelectPost={setActivePostId}
        />
      }
      main={<ReviewMain postId={activePostId} />}
      settingsView={<SettingsView />}
    />
  );
}
