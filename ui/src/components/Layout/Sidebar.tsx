import { useTranslation } from 'react-i18next';

interface SidebarProps {
  children: React.ReactNode;
}

export function Sidebar({ children }: SidebarProps) {
  const { t } = useTranslation('review');

  return (
    <aside className="app-sidebar">
      <div className="sidebar-header">
        <h2>{t('queue.title')}</h2>
      </div>
      <div className="sidebar-content">
        {children}
      </div>
    </aside>
  );
}
