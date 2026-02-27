import { useTranslation } from 'react-i18next';
import './review-queue.css';

export interface FilterState {
  status: string;
  lang: string;
  postType: string;
  search: string;
  flagType: string;
}

interface FiltersProps {
  filters: FilterState;
  onChange: (filters: FilterState) => void;
}

export function Filters({ filters, onChange }: FiltersProps) {
  const { t } = useTranslation('common');

  return (
    <div className="rq-filters">
      <div className="rq-search-wrapper">
        <input
          type="text"
          className="rq-search-input"
          placeholder={t('filters.search')}
          value={filters.search}
          onChange={(e) => onChange({ ...filters, search: e.target.value })}
        />
        {filters.search && (
          <button
            type="button"
            className="rq-search-clear"
            onClick={() => onChange({ ...filters, search: '' })}
            aria-label="Clear search"
          >
            ×
          </button>
        )}
      </div>

      <select
        value={filters.status}
        onChange={(e) => onChange({ ...filters, status: e.target.value })}
        className="rq-filter-select"
      >
        <option value="">{t('filters.allStatus')}</option>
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
        <option value="">{t('filters.allLang')}</option>
        <option value="uk">UK</option>
        <option value="ru">RU</option>
      </select>

      <select
        value={filters.postType}
        onChange={(e) => onChange({ ...filters, postType: e.target.value })}
        className="rq-filter-select"
      >
        <option value="">{t('filters.allType')}</option>
        <option value="page">Page</option>
        <option value="post">Post</option>
      </select>

      <select
        value={filters.flagType}
        onChange={(e) => onChange({ ...filters, flagType: e.target.value })}
        className="rq-filter-select"
      >
        <option value="">{t('filters.allFlags')}</option>
        <option value="accordion">{t('filters.flagAccordion')}</option>
        <option value="image">{t('filters.flagImage')}</option>
        <option value="grid_item">{t('filters.flagGrid')}</option>
        <option value="empty_post">{t('filters.flagEmpty')}</option>
      </select>
    </div>
  );
}
