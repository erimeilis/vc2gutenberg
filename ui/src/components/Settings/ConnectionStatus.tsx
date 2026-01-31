import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useApi } from '../../hooks/useApi';

interface HealthData {
  status: string;
  wordpress: boolean;
  sqlite: boolean;
}

export function ConnectionStatus() {
  const { t } = useTranslation('settings');
  const { data: health, loading, refetch } = useApi<HealthData>('/health');
  const [testing, setTesting] = useState(false);

  const handleTest = async () => {
    setTesting(true);
    refetch();
    setTimeout(() => setTesting(false), 1000);
  };

  return (
    <div className="connection-status">
      <div className="connection-row">
        <span>{t('connection.wordpress')}</span>
        <span className={health?.wordpress ? 'text-success' : 'text-danger'}>
          {loading ? '...' : health?.wordpress ? t('connection.connected') : t('connection.disconnected')}
        </span>
      </div>
      <div className="connection-row">
        <span>{t('connection.sqlite')}</span>
        <span className={health?.sqlite ? 'text-success' : 'text-danger'}>
          {loading ? '...' : health?.sqlite ? t('connection.connected') : t('connection.disconnected')}
        </span>
      </div>
      <button className="btn" onClick={handleTest} disabled={testing}>
        {testing ? t('connection.testing') : t('connection.test')}
      </button>
    </div>
  );
}
