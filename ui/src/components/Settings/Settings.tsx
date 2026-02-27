import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useApi, patchApi } from '../../hooks/useApi';
import { Button } from '../Button';
import { ConnectionStatus } from './ConnectionStatus';
import { ProgressReport } from './ProgressReport';
import './settings.css';

interface SettingsData {
  theme: string;
  language: string;
  auto_sync_translations: boolean;
  auto_remove_featured_images: boolean;
  backup_before_save: boolean;
}

interface Stats {
  total: number;
  pending: number;
  accepted: number;
  rejected: number;
  skipped: number;
  patterns: number;
}

export function Settings() {
  const { t, i18n } = useTranslation('settings');
  const { data: settings, refetch } = useApi<SettingsData>('/settings');
  const { data: stats } = useApi<Stats>('/stats');
  const [exporting, setExporting] = useState(false);

  const updateSetting = async (key: string, value: string | boolean) => {
    try {
      await patchApi('/settings', { key, value: String(value) });
      refetch();
    } catch (err) {
      console.error('[Settings] Update failed:', err);
    }
  };

  const handleLanguageChange = (lang: string) => {
    i18n.changeLanguage(lang);
    updateSetting('language', lang);
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      const res = await fetch('/api/posts?limit=9999');
      const posts = await res.json();
      const csv = generateCSV(posts);
      downloadCSV(csv, 'vc2gut-report.csv');
    } catch (err) {
      console.error('[Settings] Export failed:', err);
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="settings">
      <h2>{t('title')}</h2>

      <section className="settings-section">
        <h3>{t('appearance.title')}</h3>
        <div className="settings-row">
          <label>{t('appearance.language')}</label>
          <select
            className="settings-select"
            value={i18n.language}
            onChange={(e) => handleLanguageChange(e.target.value)}
          >
            <option value="en">English</option>
            <option value="uk">Українська</option>
          </select>
        </div>
      </section>

      <section className="settings-section">
        <h3>{t('conversion.title')}</h3>
        <div className="settings-row">
          <label>{t('conversion.autoSync')}</label>
          <input
            type="checkbox"
            checked={settings?.auto_sync_translations ?? true}
            onChange={(e) => updateSetting('auto_sync_translations', e.target.checked)}
          />
        </div>
        <div className="settings-row">
          <label>{t('conversion.autoRemoveImages')}</label>
          <input
            type="checkbox"
            checked={settings?.auto_remove_featured_images ?? true}
            onChange={(e) => updateSetting('auto_remove_featured_images', e.target.checked)}
          />
        </div>
        <div className="settings-row">
          <label>{t('conversion.backup')}</label>
          <input
            type="checkbox"
            checked={settings?.backup_before_save ?? true}
            onChange={(e) => updateSetting('backup_before_save', e.target.checked)}
          />
        </div>
      </section>

      <section className="settings-section">
        <h3>{t('connection.title')}</h3>
        <ConnectionStatus />
      </section>

      <section className="settings-section">
        <h3>{t('progress.title')}</h3>
        {stats && <ProgressReport stats={stats} />}
        <div className="settings-actions">
          <Button
            loading={exporting}
            loadingText={t('progress.exporting')}
            onClick={handleExport}
          >
            {t('progress.export')}
          </Button>
        </div>
      </section>
    </div>
  );
}

function generateCSV(posts: Array<{ post_id: number; post_type: string; status: string; lang: string | null }>): string {
  const header = 'post_id,post_type,status,lang\n';
  const rows = posts.map((p) =>
    `${p.post_id},${p.post_type},${p.status},${p.lang || ''}`
  ).join('\n');
  return header + rows;
}

function downloadCSV(csv: string, filename: string) {
  const blob = new Blob([csv], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
