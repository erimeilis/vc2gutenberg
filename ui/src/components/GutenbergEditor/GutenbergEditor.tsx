import { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import './gutenberg-editor.css';

interface GutenbergEditorProps {
  initialContent: string;
  onChange?: (content: string) => void;
  onGetContent?: (getter: () => string) => void;
}

/**
 * Gutenberg editor component.
 *
 * Currently uses a code editor for Gutenberg block markup.
 * To integrate the real Isolated Block Editor:
 * 1. npm install @automattic/isolated-block-editor @wordpress/block-library
 * 2. Add postinstall patch for unstable API string (see GitHub issue #260)
 * 3. Replace the textarea with IsolatedBlockEditor component
 * 4. Import @wordpress/block-library/build-style/style.css
 */
export function GutenbergEditor({ initialContent, onChange, onGetContent }: GutenbergEditorProps) {
  const { t } = useTranslation('review');
  const [content, setContent] = useState(initialContent);
  const [mode, setMode] = useState<'preview' | 'code'>('preview');
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    setContent(initialContent);
  }, [initialContent]);

  useEffect(() => {
    if (onGetContent) {
      onGetContent(() => content);
    }
  }, [content, onGetContent]);

  const handleChange = (value: string) => {
    setContent(value);
    onChange?.(value);
  };

  // Parse blocks for preview
  const blocks = parseBlocksForPreview(content);

  return (
    <div className="gutenberg-editor">
      <div className="editor-header">
        <h3>{t('editor.title')}</h3>
        <div className="editor-tabs">
          <button
            className={`btn ${mode === 'preview' ? 'btn-primary' : ''}`}
            onClick={() => setMode('preview')}
          >
            Preview
          </button>
          <button
            className={`btn ${mode === 'code' ? 'btn-primary' : ''}`}
            onClick={() => setMode('code')}
          >
            Code
          </button>
        </div>
      </div>

      <div className="editor-content">
        {mode === 'preview' ? (
          <div className="editor-preview">
            {blocks.map((block, i) => (
              <div key={i} className={`block-preview block-preview--${block.type}`}>
                <span className="block-label">{block.type}</span>
                <div
                  className="block-html"
                  dangerouslySetInnerHTML={{ __html: block.html }}
                />
              </div>
            ))}
          </div>
        ) : (
          <textarea
            ref={textareaRef}
            className="editor-code"
            value={content}
            onChange={(e) => handleChange(e.target.value)}
            spellCheck={false}
          />
        )}
      </div>
    </div>
  );
}

interface BlockPreview {
  type: string;
  html: string;
}

function parseBlocksForPreview(content: string): BlockPreview[] {
  const blocks: BlockPreview[] = [];
  const blockRegex = /<!-- wp:(\w+)(?:\s[^-]*)? -->([\s\S]*?)<!-- \/wp:\1 -->/g;
  let match: RegExpExecArray | null;

  while ((match = blockRegex.exec(content)) !== null) {
    blocks.push({
      type: match[1],
      html: match[2].trim(),
    });
  }

  if (blocks.length === 0 && content.trim()) {
    blocks.push({ type: 'raw', html: content });
  }

  return blocks;
}
