import { useTranslation } from 'react-i18next';

interface HeaderProps {
  view: 'review' | 'settings';
  onViewChange: (view: 'review' | 'settings') => void;
  theme: string;
  onThemeToggle: () => void;
  progress?: { accepted: number; total: number };
}

export function Header({ view, onViewChange, theme, onThemeToggle, progress }: HeaderProps) {
  const { t } = useTranslation('common');
  const pct = progress && progress.total > 0
    ? Math.round((progress.accepted / progress.total) * 100)
    : 0;

  return (
    <header className="app-header">
      <div className="header-left">
        <h1 className="header-title">{t('app.title')}</h1>
        <span className="header-subtitle">{t('app.subtitle')}</span>
      </div>

      <div className="header-center">
        {progress && progress.total > 0 && (
          <div className="progress-bar">
            <div className="progress-fill" style={{ width: `${pct}%` }} />
            <span className="progress-text">{pct}% ({progress.accepted}/{progress.total})</span>
          </div>
        )}
      </div>

      <div className="header-right">
        <nav className="header-nav">
          <button
            className={`btn ${view === 'review' ? 'btn-primary' : ''}`}
            onClick={() => onViewChange('review')}
          >
            {t('nav.review')}
          </button>
          <button
            className={`btn ${view === 'settings' ? 'btn-primary' : ''}`}
            onClick={() => onViewChange('settings')}
          >
            ⚙ {t('nav.settings')}
          </button>
        </nav>
        <button className="btn" onClick={onThemeToggle}>
          {theme === 'dark' ? '☀' : '🌙'}
        </button>
      </div>
    </header>
  );
}
