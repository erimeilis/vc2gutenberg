// Type declarations for @wordpress/* packages used in this project

declare module '@wordpress/blocks' {
  export interface BlockInstance {
    clientId: string;
    name: string;
    isValid: boolean;
    attributes: Record<string, unknown>;
    innerBlocks: BlockInstance[];
  }

  export function parse(content: string): BlockInstance[];
  export function serialize(blocks: BlockInstance[]): string;
  export function createBlock(name: string, attributes?: Record<string, unknown>, innerBlocks?: BlockInstance[]): BlockInstance;
  export function registerBlockType(name: string, settings: Record<string, unknown>): void;
}

declare module '@wordpress/block-library' {
  export function registerCoreBlocks(): void;
}

declare module '@wordpress/block-editor' {
  import type { ComponentType, ReactNode, RefObject } from 'react';
  import type { BlockInstance } from '@wordpress/blocks';

  export const BlockEditorProvider: ComponentType<{
    value: BlockInstance[];
    onInput?: (blocks: BlockInstance[]) => void;
    onChange?: (blocks: BlockInstance[]) => void;
    settings?: Record<string, unknown>;
    children?: ReactNode;
  }>;

  export const BlockCanvas: ComponentType<{
    height?: string;
    shouldIframe?: boolean;
    styles?: Array<{ css: string }>;
    children?: ReactNode;
  }>;

  export const BlockToolbar: ComponentType<{
    hideDragHandle?: boolean;
  }>;

  export const Inserter: ComponentType<{
    position?: string;
    rootClientId?: string;
    isAppender?: boolean;
  }>;

  export const BlockList: ComponentType<Record<string, unknown>>;

  export const WritingFlow: ComponentType<{
    children?: ReactNode;
    className?: string;
    tabIndex?: number;
    style?: React.CSSProperties;
  }>;

  export const BlockTools: ComponentType<{
    children?: ReactNode;
    __unstableContentRef?: RefObject<HTMLElement | null>;
    className?: string;
    style?: React.CSSProperties;
  }>;

  export const BlockInspector: ComponentType<Record<string, unknown>>;

  export const ObserveTyping: ComponentType<{
    children?: ReactNode;
  }>;

  export const BlockSelectionClearer: ComponentType<{
    children?: ReactNode;
    className?: string;
    style?: React.CSSProperties;
  }>;

  export const BlockEditorKeyboardShortcuts: ComponentType<Record<string, unknown>>;

  export const CopyHandler: ComponentType<{
    children?: ReactNode;
  }>;

  export const MultiSelectScrollIntoView: ComponentType<Record<string, unknown>>;

  export const NavigableToolbar: ComponentType<{
    children?: ReactNode;
    focusOnMount?: boolean;
    className?: string;
    'aria-label'?: string;
  }>;

  export const DefaultBlockAppender: ComponentType<Record<string, unknown>>;
}

declare module '@wordpress/data' {
  export function useSelect<T>(selector: (select: (store: string) => Record<string, unknown>) => T, deps?: unknown[]): T;
  export function useDispatch(store?: string): Record<string, (...args: unknown[]) => unknown>;
  export function select(store: string): Record<string, unknown>;
  export function dispatch(store: string): Record<string, (...args: unknown[]) => unknown>;
}

declare module '@wordpress/components' {
  import type { ComponentType, ReactNode, RefObject } from 'react';

  export const Popover: ComponentType<{
    children?: ReactNode;
    position?: string;
    className?: string;
    onClose?: () => void;
  }> & {
    Slot: ComponentType<{
      name?: string;
      ref?: RefObject<HTMLElement>;
    }>;
  };

  export const SlotFillProvider: ComponentType<{
    children?: ReactNode;
  }>;
}

declare module '@wordpress/keyboard-shortcuts' {
  import type { ComponentType } from 'react';

  export const ShortcutProvider: ComponentType<{
    children?: React.ReactNode;
  }>;
}

declare module '@wordpress/compose' {
  export function useViewportMatch(viewport: string, operator?: string): boolean;
}

// CSS module declarations for WordPress stylesheets
declare module '@wordpress/components/build-style/style.css';
declare module '@wordpress/block-editor/build-style/style.css';
declare module '@wordpress/block-library/build-style/style.css';
declare module '@wordpress/block-library/build-style/editor.css';
