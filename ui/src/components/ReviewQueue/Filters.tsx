import { useTranslation } from 'react-i18next';
import './review-queue.css';

export interface FilterState {
  status: string;
  lang: string;
  postType: string;
}

interface FiltersProps {
  filters: FilterState;
  onChange: (filters: FilterState) => void;
}

export function Filters({ filters, onChange }: FiltersProps) {
  const { t } = useTranslation('common');

  return (
    <div className="rq-filters">
      <select
        value={filters.status}
        onChange={(e) => onChange({ ...filters, status: e.target.value })}
        className="rq-filter-select"
      >
        <option value="">{t('filters.all')} {t('filters.status')}</option>
        <option value="pending">Pending</option>
        <option value="accepted">Accepted</option>
        <option value="rejected">Rejected</option>
        <option value="skipped">Skipped</option>
      </select>

      <select
        value={filters.lang}
        onChange={(e) => onChange({ ...filters, lang: e.target.value })}
        className="rq-filter-select"
      >
        <option value="">{t('filters.all')} {t('filters.language')}</option>
        <option value="uk">UK</option>
        <option value="ru">RU</option>
      </select>

      <select
        value={filters.postType}
        onChange={(e) => onChange({ ...filters, postType: e.target.value })}
        className="rq-filter-select"
      >
        <option value="">{t('filters.all')} {t('filters.postType')}</option>
        <option value="page">Page</option>
        <option value="post">Post</option>
      </select>
    </div>
  );
}
