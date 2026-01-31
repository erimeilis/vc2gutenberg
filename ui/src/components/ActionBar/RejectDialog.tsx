import { useState } from 'react';
import { useTranslation } from 'react-i18next';

interface RejectDialogProps {
  loading: boolean;
  onConfirm: (note?: string) => void;
  onCancel: () => void;
}

export function RejectDialog({ loading, onConfirm, onCancel }: RejectDialogProps) {
  const { t } = useTranslation('review');
  const [note, setNote] = useState('');

  return (
    <div className="dialog-overlay" onClick={onCancel}>
      <div className="dialog" onClick={(e) => e.stopPropagation()}>
        <h3>{t('dialog.rejectTitle')}</h3>
        <p>{t('dialog.rejectMessage')}</p>

        <textarea
          className="dialog-textarea"
          placeholder={t('dialog.notePlaceholder')}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={3}
        />

        <div className="dialog-actions">
          <button className="btn" onClick={onCancel} disabled={loading}>
            {t('dialog.cancel')}
          </button>
          <button
            className="btn btn-danger"
            onClick={() => onConfirm(note || undefined)}
            disabled={loading}
          >
            {loading ? t('dialog.saving') : t('dialog.confirmReject')}
          </button>
        </div>
      </div>
    </div>
  );
}
