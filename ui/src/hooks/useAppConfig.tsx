import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

interface AppConfig {
  siteUrl: string | null;
  loading: boolean;
  scanning: boolean;
}

const AppConfigContext = createContext<AppConfig>({ siteUrl: null, loading: true, scanning: false });

export function AppConfigProvider({ children }: { children: ReactNode }) {
  const [config, setConfig] = useState<AppConfig>({ siteUrl: null, loading: true, scanning: false });

  useEffect(() => {
    fetch('/api/health')
      .then((res) => res.json())
      .then((data) => {
        setConfig({ siteUrl: data.siteUrl || null, loading: false, scanning: true });

        // Background scan — UI loads immediately, data updates lazily when done
        fetch('/api/scan', { method: 'POST' })
          .then((res) => res.json())
          .then((scanResult) => {
            console.log(`[vc2gut] Background scan complete: ${scanResult.scanned} posts, ${scanResult.patterns} patterns`);
            setConfig((prev) => ({ ...prev, scanning: false }));
            window.dispatchEvent(new Event('vc2gut:scan-complete'));
          })
          .catch((err) => {
            console.error('[vc2gut] Background scan failed:', err);
            setConfig((prev) => ({ ...prev, scanning: false }));
          });
      })
      .catch(() => {
        setConfig({ siteUrl: null, loading: false, scanning: false });
      });
  }, []);

  return (
    <AppConfigContext.Provider value={config}>
      {children}
    </AppConfigContext.Provider>
  );
}

export function useAppConfig() {
  return useContext(AppConfigContext);
}
