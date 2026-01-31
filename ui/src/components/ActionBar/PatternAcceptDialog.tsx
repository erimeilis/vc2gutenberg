import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useApi, postApi } from '../../hooks/useApi';

interface PatternAcceptDialogProps {
  post: {
    post_id: number;
  };
  onDone: () => void;
  onCancel: () => void;
}

interface PatternInfo {
  pattern_id: number;
  fingerprint: string;
  post_count: number;
  sample_shortcode: string;
}

export function PatternAcceptDialog({ post, onDone, onCancel }: PatternAcceptDialogProps) {
  const { t } = useTranslation('review');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{ accepted: number } | null>(null);

  const { data: postDetail } = useApi<{
    fingerprint: string;
    pattern_id: number;
  }>(`/posts/${post.post_id}`);

  const { data: patterns } = useApi<PatternInfo[]>('/patterns');

  const pattern = patterns?.find((p) => p.pattern_id === postDetail?.pattern_id);

  const handleAcceptPattern = async () => {
    if (!pattern) return;
    setLoading(true);
    try {
      const res = await postApi<{ accepted?: number }>(`/patterns/${pattern.pattern_id}/accept`);
      setResult({ accepted: res.accepted ?? 0 });
    } catch (err) {
      console.error('[PatternAcceptDialog] Batch accept failed:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // auto-close after showing result
  }, [result]);

  if (result) {
    return (
      <div className="dialog-overlay" onClick={onDone}>
        <div className="dialog" onClick={(e) => e.stopPropagation()}>
          <h3>{t('dialog.patternDoneTitle')}</h3>
          <p>{t('dialog.patternDoneMessage', { count: result.accepted })}</p>
          <div className="dialog-actions">
            <button className="btn btn-primary" onClick={onDone}>
              {t('dialog.ok')}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="dialog-overlay" onClick={onCancel}>
      <div className="dialog" onClick={(e) => e.stopPropagation()}>
        <h3>{t('dialog.patternTitle')}</h3>

        {pattern ? (
          <>
            <p>
              {t('dialog.patternMessage', { count: pattern.post_count })}
            </p>
            <div className="dialog-code">
              <code>{pattern.sample_shortcode?.slice(0, 200)}...</code>
            </div>
            <p className="text-warning">{t('dialog.patternWarning')}</p>
          </>
        ) : (
          <p className="text-muted">{t('status.loading')}</p>
        )}

        <div className="dialog-actions">
          <button className="btn" onClick={onCancel} disabled={loading}>
            {t('dialog.cancel')}
          </button>
          <button
            className="btn btn-primary"
            onClick={handleAcceptPattern}
            disabled={loading || !pattern}
          >
            {loading ? t('dialog.saving') : t('dialog.confirmPattern')}
          </button>
        </div>
      </div>
    </div>
  );
}
