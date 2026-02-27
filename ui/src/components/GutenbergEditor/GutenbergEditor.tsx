import { Component, useState, useEffect, useCallback, useRef } from 'react';
import type { ReactNode, ErrorInfo } from 'react';
import { useTranslation } from 'react-i18next';
import { parse, serialize } from '@wordpress/blocks';
import type { BlockInstance } from '@wordpress/blocks';
import { registerCoreBlocks } from '@wordpress/block-library';
import {
  BlockEditorProvider,
  WritingFlow,
  BlockList,
  BlockToolbar,
  BlockInspector,
  BlockTools,
  ObserveTyping,
  BlockSelectionClearer,
  BlockEditorKeyboardShortcuts,
  Inserter,
} from '@wordpress/block-editor';
import { Popover, SlotFillProvider } from '@wordpress/components';
import { ShortcutProvider } from '@wordpress/keyboard-shortcuts';

// WordPress component & editor styles
import '@wordpress/components/build-style/style.css';
import '@wordpress/block-editor/build-style/style.css';
import '@wordpress/block-library/build-style/style.css';
import '@wordpress/block-library/build-style/editor.css';
import './gutenberg-editor.css';

// Register core blocks once at module level
let coreBlocksRegistered = false;
if (!coreBlocksRegistered) {
  registerCoreBlocks();
  coreBlocksRegistered = true;
}

// Default color palette (WordPress default)
const DEFAULT_PALETTE = [
  { name: 'Black', slug: 'black', color: '#000000' },
  { name: 'Cyan bluish gray', slug: 'cyan-bluish-gray', color: '#abb8c3' },
  { name: 'White', slug: 'white', color: '#ffffff' },
  { name: 'Pale pink', slug: 'pale-pink', color: '#f78da7' },
  { name: 'Vivid red', slug: 'vivid-red', color: '#cf2e2e' },
  { name: 'Luminous vivid orange', slug: 'luminous-vivid-orange', color: '#ff6900' },
  { name: 'Luminous vivid amber', slug: 'luminous-vivid-amber', color: '#fcb900' },
  { name: 'Light green cyan', slug: 'light-green-cyan', color: '#7bdcb5' },
  { name: 'Vivid green cyan', slug: 'vivid-green-cyan', color: '#00d084' },
  { name: 'Pale cyan blue', slug: 'pale-cyan-blue', color: '#8ed1fc' },
  { name: 'Vivid cyan blue', slug: 'vivid-cyan-blue', color: '#0693e3' },
  { name: 'Vivid purple', slug: 'vivid-purple', color: '#9b51e0' },
];

const DEFAULT_FONT_SIZES = [
  { name: 'Small', size: '13px', slug: 'small' },
  { name: 'Medium', size: '20px', slug: 'medium' },
  { name: 'Large', size: '36px', slug: 'large' },
  { name: 'Extra Large', size: '42px', slug: 'x-large' },
];

const DEFAULT_SPACING_SIZES = [
  { name: '1', slug: '20', size: '20px' },
  { name: '2', slug: '30', size: '30px' },
  { name: '3', slug: '40', size: 'clamp(30px, 5vw, 40px)' },
  { name: '4', slug: '50', size: 'clamp(40px, 6vw, 50px)' },
  { name: '5', slug: '60', size: 'clamp(50px, 7vw, 60px)' },
  { name: '6', slug: '70', size: 'clamp(60px, 8vw, 70px)' },
  { name: '7', slug: '80', size: 'clamp(70px, 9vw, 80px)' },
];

// Editor settings — enable layout support, wide alignment, etc.
// Uses theme.json structure under __experimentalFeatures
const EDITOR_SETTINGS = {
  hasFixedToolbar: true,
  alignWide: true,
  supportsLayout: true,
  maxWidth: 840,
  // Deprecated flags (still needed for compat)
  enableCustomSpacing: true,
  enableCustomLineHeight: true,
  enableCustomUnits: ['px', 'em', 'rem', 'vh', 'vw', '%'],
  // theme.json-structured features
  __experimentalFeatures: {
    color: {
      custom: true,
      customGradient: true,
      palette: {
        default: DEFAULT_PALETTE,
      },
      gradients: {
        default: [],
      },
      text: true,
      background: true,
      link: true,
    },
    typography: {
      customFontSize: true,
      lineHeight: true,
      fontStyle: true,
      fontWeight: true,
      letterSpacing: true,
      textDecoration: true,
      textTransform: true,
      dropCap: true,
      fontSizes: {
        default: DEFAULT_FONT_SIZES,
      },
    },
    spacing: {
      padding: true,
      margin: true,
      blockGap: true,
      units: ['px', 'em', 'rem', 'vh', 'vw', '%'],
      spacingSizes: {
        default: DEFAULT_SPACING_SIZES,
      },
    },
    border: {
      color: true,
      radius: true,
      style: true,
      width: true,
    },
    dimensions: {
      minHeight: true,
    },
    position: {
      sticky: true,
    },
  },
};

// Error boundary: catches Gutenberg crashes and falls back to code editor
class EditorErrorBoundary extends Component<
  { children: ReactNode; fallback: (error: string) => ReactNode },
  { error: string | null }
> {
  state: { error: string | null } = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error: error.message };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[GutenbergEditor] crash:', error, info.componentStack);
  }

  render() {
    if (this.state.error) {
      return this.props.fallback(this.state.error);
    }
    return this.props.children;
  }
}

interface GutenbergEditorProps {
  initialContent: string;
  onChange?: (content: string) => void;
  onGetContent?: (getter: () => string) => void;
}

export function GutenbergEditor({ initialContent, onChange, onGetContent }: GutenbergEditorProps) {
  const { t } = useTranslation('review');
  const [blocks, setBlocks] = useState<BlockInstance[]>(() => parse(initialContent || ''));
  const blocksRef = useRef(blocks);
  const initialBlockCountRef = useRef(blocks.length);
  const contentRef = useRef<HTMLDivElement>(null);

  // No useEffect to re-parse initialContent — the component remounts via key
  // when switching posts, so useState initializer handles the parse once.

  // Provide a getter for the parent to retrieve current editor content
  useEffect(() => {
    if (onGetContent) {
      onGetContent(() => serialize(blocksRef.current));
    }
  }, [onGetContent]);

  const handleBlocksChange = useCallback((newBlocks: BlockInstance[]) => {
    // Guard: BlockEditorProvider can fire onChange during store initialization
    // with empty blocks. Don't replace real content with nothing.
    if (newBlocks.length === 0 && initialBlockCountRef.current > 0) {
      return;
    }
    setBlocks(newBlocks);
    blocksRef.current = newBlocks;
    const html = serialize(newBlocks);
    onChange?.(html);
  }, [onChange]);

  const codeFallback = (error?: string) => (
    <div className="gutenberg-editor">
      <div className="editor-header">
        <h3>{t('editor.title')}</h3>
        <span className="editor-error-badge">Code Mode{error ? ` — ${error}` : ''}</span>
      </div>
      <div className="editor-content">
        <textarea
          className="editor-code"
          defaultValue={initialContent}
          onChange={(e) => onChange?.(e.target.value)}
          spellCheck={false}
        />
      </div>
    </div>
  );

  return (
    <EditorErrorBoundary fallback={codeFallback}>
      <ShortcutProvider>
        <SlotFillProvider>
          <div className="gutenberg-editor gutenberg-editor--real">
            <BlockEditorProvider
              value={blocks}
              onInput={handleBlocksChange}
              onChange={handleBlocksChange}
              settings={EDITOR_SETTINGS}
            >
              {/* Fixed toolbar at top */}
              <div className="gutenberg-editor__toolbar">
                <Inserter />
                <BlockToolbar />
              </div>

              {/* Main body: canvas + inspector sidebar */}
              <div className="gutenberg-editor__body">
                {/* Editor canvas */}
                <div className="gutenberg-editor__canvas">
                  <BlockSelectionClearer
                    className="gutenberg-editor__selection-clearer"
                  >
                    <BlockTools
                      __unstableContentRef={contentRef}
                      className="gutenberg-editor__block-tools"
                    >
                      <BlockEditorKeyboardShortcuts />
                      <WritingFlow
                        className="editor-styles-wrapper"
                        tabIndex={-1}
                      >
                        <ObserveTyping>
                          <div ref={contentRef}>
                            <BlockList />
                          </div>
                        </ObserveTyping>
                      </WritingFlow>
                    </BlockTools>
                  </BlockSelectionClearer>
                </div>

                {/* Inspector sidebar */}
                <div className="gutenberg-editor__sidebar">
                  <div className="gutenberg-editor__sidebar-header">
                    <h3>Block Settings</h3>
                  </div>
                  <div className="gutenberg-editor__sidebar-content">
                    <BlockInspector />
                  </div>
                </div>
              </div>

              {/* Popover slot for floating UI (color pickers, link popover, etc.) */}
              <Popover.Slot />
            </BlockEditorProvider>
          </div>
        </SlotFillProvider>
      </ShortcutProvider>
    </EditorErrorBoundary>
  );
}
