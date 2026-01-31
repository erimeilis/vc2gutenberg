import { useTranslation } from 'react-i18next';

interface ProgressReportProps {
  stats: {
    total: number;
    pending: number;
    accepted: number;
    rejected: number;
    skipped: number;
    patterns: number;
  };
}

export function ProgressReport({ stats }: ProgressReportProps) {
  const { t } = useTranslation('settings');
  const pct = stats.total > 0 ? Math.round((stats.accepted / stats.total) * 100) : 0;

  return (
    <div className="progress-report">
      <div className="progress-bar-container">
        <div className="progress-bar-fill" style={{ width: `${pct}%` }} />
        <span className="progress-bar-label">{pct}%</span>
      </div>

      <div className="progress-stats">
        <div className="stat-item">
          <span className="stat-value">{stats.total}</span>
          <span className="stat-label">{t('progress.total')}</span>
        </div>
        <div className="stat-item">
          <span className="stat-value text-success">{stats.accepted}</span>
          <span className="stat-label">{t('progress.accepted')}</span>
        </div>
        <div className="stat-item">
          <span className="stat-value text-danger">{stats.rejected}</span>
          <span className="stat-label">{t('progress.rejected')}</span>
        </div>
        <div className="stat-item">
          <span className="stat-value text-warning">{stats.pending}</span>
          <span className="stat-label">{t('progress.pending')}</span>
        </div>
        <div className="stat-item">
          <span className="stat-value">{stats.skipped}</span>
          <span className="stat-label">{t('progress.skipped')}</span>
        </div>
        <div className="stat-item">
          <span className="stat-value text-accent">{stats.patterns}</span>
          <span className="stat-label">{t('progress.patterns')}</span>
        </div>
      </div>
    </div>
  );
}
