import { useTranslation } from 'react-i18next';
import './source-preview.css';

interface Flag {
  type: 'image' | 'accordion' | 'nav_table' | 'message' | 'empty_post';
  description: string;
}

interface FlaggedOverlayProps {
  flags: Flag[];
}

export function FlaggedOverlay({ flags }: FlaggedOverlayProps) {
  const { t } = useTranslation('review');

  if (flags.length === 0) return null;

  return (
    <div className="flagged-overlay">
      <div className="flagged-title">{t('source.flagged')}</div>
      {flags.map((flag, i) => (
        <div key={i} className={`flagged-item flagged-item--${flag.type}`}>
          <span className="flagged-badge">{flag.type}</span>
          <span className="flagged-desc">{flag.description}</span>
        </div>
      ))}
    </div>
  );
}
