import { useTranslation } from 'react-i18next';
import { NavLink } from 'react-router-dom';
import { Button } from '../Button';
import { useAnimatedNumber } from '../../hooks/useAnimatedNumber';

interface HeaderProps {
  theme: string;
  onThemeToggle: () => void;
  progress?: { accepted: number; total: number };
}

export function Header({ theme, onThemeToggle, progress }: HeaderProps) {
  const { t } = useTranslation('common');
  const accepted = progress?.accepted ?? 0;
  const total = progress?.total ?? 0;
  const animatedAccepted = useAnimatedNumber(accepted);
  const animatedTotal = useAnimatedNumber(total);
  const pct = animatedTotal > 0
    ? Math.round((animatedAccepted / animatedTotal) * 100)
    : 0;

  return (
    <header className="app-header">
      <div className="header-left">
        <h1 className="header-title">{t('app.title')}</h1>
        <span className="header-subtitle">{t('app.subtitle')}</span>
      </div>

      <div className="header-center">
        {total > 0 && (
          <div className="progress-bar">
            <div className="progress-fill" style={{ width: `${pct}%` }} />
            <span className="progress-text">{pct}% ({animatedAccepted}/{animatedTotal})</span>
          </div>
        )}
      </div>

      <div className="header-right">
        <nav className="header-nav">
          <NavLink
            to="/review"
            className={({ isActive }) => `btn btn--md ${isActive ? 'btn--primary' : 'btn--default'}`}
          >
            {t('nav.review')}
          </NavLink>
          <NavLink
            to="/settings"
            className={({ isActive }) => `btn btn--md ${isActive ? 'btn--primary' : 'btn--default'}`}
          >
            {t('nav.settings')}
          </NavLink>
        </nav>
        <Button size="sm" onClick={onThemeToggle}>
          {theme === 'dark' ? '☀' : '🌙'}
        </Button>
      </div>
    </header>
  );
}
