import { useState, useEffect } from 'react';
import { Header } from './Header';
import { Sidebar } from './Sidebar';
import { useApi, patchApi } from '../../hooks/useApi';
import './layout.css';

interface Stats {
  total: number;
  pending: number;
  accepted: number;
  rejected: number;
  skipped: number;
  patterns: number;
}

interface LayoutProps {
  sidebar: React.ReactNode;
  main: React.ReactNode;
  settingsView: React.ReactNode;
}

export function Layout({ sidebar, main, settingsView }: LayoutProps) {
  const [view, setView] = useState<'review' | 'settings'>('review');
  const [theme, setTheme] = useState<string>(() => {
    return document.documentElement.getAttribute('data-theme') || 'dark';
  });

  const { data: stats } = useApi<Stats>('/stats');

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  const handleThemeToggle = async () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    try {
      await patchApi('/settings', { key: 'theme', value: next });
    } catch {
      // Settings save failed, but theme is still applied locally
    }
  };

  return (
    <div className="app-layout">
      <Header
        view={view}
        onViewChange={setView}
        theme={theme}
        onThemeToggle={handleThemeToggle}
        progress={stats ? { accepted: stats.accepted, total: stats.total } : undefined}
      />

      {view === 'review' ? (
        <div className="app-body">
          <Sidebar>{sidebar}</Sidebar>
          <main className="app-main">{main}</main>
        </div>
      ) : (
        <div className="app-body">
          <main className="app-main app-main--full">{settingsView}</main>
        </div>
      )}
    </div>
  );
}
