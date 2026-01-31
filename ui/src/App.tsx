import { useTranslation } from 'react-i18next';
import { Layout } from './components/Layout/Layout';

function ReviewSidebar() {
  const { t } = useTranslation('review');
  return <div className="text-muted">{t('queue.noPatterns')}</div>;
}

function ReviewMain() {
  const { t } = useTranslation('common');
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%' }}>
      <p className="text-muted">{t('status.noData')}</p>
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
  return (
    <Layout
      sidebar={<ReviewSidebar />}
      main={<ReviewMain />}
      settingsView={<SettingsView />}
    />
  );
}
