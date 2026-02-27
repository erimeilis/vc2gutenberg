import { useTranslation } from 'react-i18next';
import { useAnimatedNumber } from '../../hooks/useAnimatedNumber';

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
  const animatedTotal = useAnimatedNumber(stats.total);
  const animatedAccepted = useAnimatedNumber(stats.accepted);
  const animatedRejected = useAnimatedNumber(stats.rejected);
  const animatedPending = useAnimatedNumber(stats.pending);
  const animatedSkipped = useAnimatedNumber(stats.skipped);
  const animatedPatterns = useAnimatedNumber(stats.patterns);
  const pct = animatedTotal > 0 ? Math.round((animatedAccepted / animatedTotal) * 100) : 0;

  return (
    <div className="progress-report">
      <div className="progress-bar-container">
        <div className="progress-bar-fill" style={{ width: `${pct}%` }} />
        <span className="progress-bar-label">{pct}%</span>
      </div>

      <div className="progress-stats">
        <div className="stat-item">
          <span className="stat-value">{animatedTotal}</span>
          <span className="stat-label">{t('progress.total')}</span>
        </div>
        <div className="stat-item">
          <span className="stat-value text-success">{animatedAccepted}</span>
          <span className="stat-label">{t('progress.accepted')}</span>
        </div>
        <div className="stat-item">
          <span className="stat-value text-danger">{animatedRejected}</span>
          <span className="stat-label">{t('progress.rejected')}</span>
        </div>
        <div className="stat-item">
          <span className="stat-value text-warning">{animatedPending}</span>
          <span className="stat-label">{t('progress.pending')}</span>
        </div>
        <div className="stat-item">
          <span className="stat-value">{animatedSkipped}</span>
          <span className="stat-label">{t('progress.skipped')}</span>
        </div>
        <div className="stat-item">
          <span className="stat-value text-accent">{animatedPatterns}</span>
          <span className="stat-label">{t('progress.patterns')}</span>
        </div>
      </div>
    </div>
  );
}
