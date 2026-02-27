import { useTranslation } from 'react-i18next';
import { Button } from '../Button';

interface AcceptDialogProps {
  post: {
    post_id: number;
    translationPair: {
      post_id: number;
      lang: string | null;
      sameFingerprint: boolean;
    } | null;
  };
  loading: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function AcceptDialog({ post, loading, onConfirm, onCancel }: AcceptDialogProps) {
  const { t } = useTranslation('review');

  return (
    <div className="dialog-overlay" onClick={onCancel}>
      <div className="dialog" onClick={(e) => e.stopPropagation()}>
        <h3>{t('dialog.acceptTitle')}</h3>
        <p>{t('dialog.acceptMessage', { id: post.post_id })}</p>

        {post.translationPair?.sameFingerprint && (
          <p className="text-success">
            {t('dialog.pairWillSync', { lang: post.translationPair.lang?.toUpperCase() })}
          </p>
        )}

        {post.translationPair && !post.translationPair.sameFingerprint && (
          <p className="text-warning">
            {t('dialog.pairDifferent')}
          </p>
        )}

        <div className="dialog-actions">
          <Button onClick={onCancel} disabled={loading}>
            {t('dialog.cancel')}
          </Button>
          <Button
            variant="success"
            loading={loading}
            loadingText={t('dialog.saving')}
            onClick={onConfirm}
          >
            {t('dialog.confirm')}
          </Button>
        </div>
      </div>
    </div>
  );
}
