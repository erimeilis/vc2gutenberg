import { useState } from 'react';
import { useTranslation } from 'react-i18next';

interface LinkedFaq {
  id: number;
  title: string;
  answer: string;
  answerShort: string | null;
}

interface LinkedFaqsPanelProps {
  faqs: LinkedFaq[];
  faqEnabled: boolean;
}

export function LinkedFaqsPanel({ faqs, faqEnabled }: LinkedFaqsPanelProps) {
  const { t } = useTranslation('review');
  const [expandedIds, setExpandedIds] = useState<Set<number>>(new Set());

  const toggleExpand = (id: number) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  return (
    <div className="linked-faqs-panel">
      <div className="linked-faqs-header">
        <span className="linked-faqs-title">{t('source.linkedFaqs')}</span>
        <span className={`linked-faqs-status ${faqEnabled ? 'enabled' : 'disabled'}`}>
          {faqEnabled ? t('source.faqEnabled') : t('source.faqDisabled')}
        </span>
      </div>
      <div className="linked-faqs-list">
        {faqs.map((faq) => (
          <div key={faq.id} className="linked-faq-item">
            <button
              type="button"
              className="linked-faq-toggle"
              onClick={() => toggleExpand(faq.id)}
              aria-expanded={expandedIds.has(faq.id)}
            >
              <span className="linked-faq-id">#{faq.id}</span>
              <span className="linked-faq-title">{faq.title}</span>
              <span className="linked-faq-chevron">{expandedIds.has(faq.id) ? '▼' : '▶'}</span>
            </button>
            {expandedIds.has(faq.id) && (
              <div className="linked-faq-content">
                {faq.answerShort && (
                  <div className="linked-faq-short">
                    <strong>{t('source.faqShortAnswer')}:</strong> {faq.answerShort}
                  </div>
                )}
                <div className="linked-faq-answer" dangerouslySetInnerHTML={{ __html: faq.answer }} />
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
