import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Layout } from './components/Layout/Layout';
import { ReviewQueue } from './components/ReviewQueue/ReviewQueue';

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
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%' }}>
      <p className="text-muted">Post #{postId} selected - preview coming in Task 12</p>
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
