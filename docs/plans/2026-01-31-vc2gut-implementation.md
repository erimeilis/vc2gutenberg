# VC2Gut Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build a universal Visual Composer to Gutenberg migration tool with interactive A/B review UI.

**Architecture:** TypeScript monorepo (npm workspaces) with CLI/backend (Express + mysql2 + better-sqlite3) and React frontend (Vite + Isolated Block Editor). The CLI parses VC shortcodes into an AST, converts to Gutenberg blocks, and serves an API. The React UI provides side-by-side source/converted preview with a real Gutenberg editor for manual edits.

**Tech Stack:** TypeScript 5.x, Node 22, React 19, Vite 6, Vitest 3, Express 5, mysql2, better-sqlite3 12.x, @automattic/isolated-block-editor 2.29.0, i18next, CSS custom properties (dark/light)

**Design doc:** `docs/plans/2026-01-31-vc2gut-design.md`

---

## Task 1: Monorepo Scaffolding

**Files:**
- Create: `package.json` (root workspace)
- Create: `cli/package.json`
- Create: `cli/tsconfig.json`
- Create: `cli/src/index.ts`
- Create: `ui/package.json`
- Create: `ui/tsconfig.json`
- Create: `ui/vite.config.ts`
- Create: `ui/index.html`
- Create: `ui/src/main.tsx`
- Create: `ui/src/App.tsx`
- Create: `vitest.config.ts` (root)
- Modify: `.gitignore`

**Step 1: Create root package.json with workspaces**

```json
{
  "name": "vc2gut",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "workspaces": ["cli", "ui"],
  "scripts": {
    "dev": "concurrently \"npm run dev:cli\" \"npm run dev:ui\"",
    "dev:cli": "npm run dev -w cli",
    "dev:ui": "npm run dev -w ui",
    "build": "npm run build -w cli && npm run build -w ui",
    "test": "vitest",
    "lint": "tsc --noEmit -p cli/tsconfig.json && tsc --noEmit -p ui/tsconfig.json"
  },
  "devDependencies": {
    "concurrently": "^9.1.0",
    "typescript": "^5.7.0",
    "vitest": "^3.0.0",
    "@types/node": "^22.0.0"
  }
}
```

**Step 2: Create cli/package.json**

```json
{
  "name": "@vc2gut/cli",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "tsx watch src/index.ts",
    "build": "tsc",
    "start": "node dist/index.js"
  },
  "dependencies": {
    "better-sqlite3": "^12.6.0",
    "dotenv": "^16.4.0",
    "express": "^5.0.0",
    "mysql2": "^3.12.0",
    "cors": "^2.8.5"
  },
  "devDependencies": {
    "@types/better-sqlite3": "^7.6.0",
    "@types/express": "^5.0.0",
    "@types/cors": "^2.8.0",
    "tsx": "^4.19.0"
  }
}
```

**Step 3: Create cli/tsconfig.json**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "lib": ["ES2022"],
    "outDir": "dist",
    "rootDir": "src",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "resolveJsonModule": true,
    "declaration": true,
    "declarationMap": true,
    "sourceMap": true
  },
  "include": ["src/**/*"],
  "exclude": ["node_modules", "dist"]
}
```

**Step 4: Create cli/src/index.ts (placeholder)**

```typescript
console.log('VC2Gut CLI starting...');
```

**Step 5: Create ui/package.json**

```json
{
  "name": "@vc2gut/ui",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "tsc && vite build",
    "preview": "vite preview"
  },
  "dependencies": {
    "react": "^19.0.0",
    "react-dom": "^19.0.0",
    "i18next": "^24.2.0",
    "react-i18next": "^15.4.0",
    "i18next-browser-languagedetector": "^8.0.0"
  },
  "devDependencies": {
    "@types/react": "^19.0.0",
    "@types/react-dom": "^19.0.0",
    "@vitejs/plugin-react": "^4.3.0",
    "vite": "^6.0.0"
  }
}
```

**Step 6: Create ui/tsconfig.json**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "jsx": "react-jsx",
    "outDir": "dist",
    "rootDir": "src",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "resolveJsonModule": true,
    "noEmit": true
  },
  "include": ["src/**/*"],
  "exclude": ["node_modules", "dist"]
}
```

**Step 7: Create ui/vite.config.ts**

```typescript
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    proxy: {
      '/api': 'http://localhost:3001',
    },
  },
});
```

**Step 8: Create ui/index.html**

```html
<!DOCTYPE html>
<html lang="en" data-theme="dark">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>VC2Gut - Visual Composer to Gutenberg Migration</title>
</head>
<body>
  <div id="root"></div>
  <script type="module" src="/src/main.tsx"></script>
</body>
</html>
```

**Step 9: Create ui/src/main.tsx and ui/src/App.tsx (minimal)**

```tsx
// main.tsx
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
```

```tsx
// App.tsx
export function App() {
  return <div>VC2Gut</div>;
}
```

**Step 10: Create root vitest.config.ts**

```typescript
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    projects: ['cli', 'ui'],
  },
});
```

**Step 11: Update .gitignore**

```
node_modules/
dist/
data/
.env
*.db
*.db-journal
.DS_Store
*.tsbuildinfo
```

**Step 12: Install dependencies and verify**

Run: `npm install`
Expected: Clean install, both workspaces resolve

Run: `npm run lint`
Expected: No type errors

**Step 13: Commit**

```
feat: scaffold monorepo with cli and ui workspaces
```

---

## Task 2: VC Shortcode Parser

**Files:**
- Create: `cli/src/parser/types.ts`
- Create: `cli/src/parser/tokenizer.ts`
- Create: `cli/src/parser/ast-builder.ts`
- Create: `cli/src/parser/index.ts`
- Test: `cli/src/parser/__tests__/tokenizer.test.ts`
- Test: `cli/src/parser/__tests__/ast-builder.test.ts`

**Step 1: Create types**

```typescript
// cli/src/parser/types.ts
export interface VCNode {
  tag: string;
  attrs: Record<string, string>;
  children: VCNode[];
  content: string;
}

export interface Token {
  type: 'open' | 'close' | 'self-closing' | 'content';
  tag?: string;
  attrs?: Record<string, string>;
  content?: string;
  position: number;
}
```

**Step 2: Write failing tests for tokenizer**

```typescript
// cli/src/parser/__tests__/tokenizer.test.ts
import { describe, it, expect } from 'vitest';
import { tokenize } from '../tokenizer';

describe('tokenizer', () => {
  it('tokenizes a simple self-closing shortcode', () => {
    const tokens = tokenize('[vc_empty_space height="20px"]');
    expect(tokens).toHaveLength(1);
    expect(tokens[0].type).toBe('self-closing');
    expect(tokens[0].tag).toBe('vc_empty_space');
    expect(tokens[0].attrs?.height).toBe('20px');
  });

  it('tokenizes open and close tags with content', () => {
    const tokens = tokenize('[vc_column_text]Hello world[/vc_column_text]');
    expect(tokens).toHaveLength(3);
    expect(tokens[0].type).toBe('open');
    expect(tokens[0].tag).toBe('vc_column_text');
    expect(tokens[1].type).toBe('content');
    expect(tokens[1].content).toBe('Hello world');
    expect(tokens[2].type).toBe('close');
    expect(tokens[2].tag).toBe('vc_column_text');
  });

  it('tokenizes multiple attributes', () => {
    const tokens = tokenize('[vc_column width="1/2" offset="vc_col-md-6"]');
    expect(tokens[0].attrs?.width).toBe('1/2');
    expect(tokens[0].attrs?.offset).toBe('vc_col-md-6');
  });

  it('handles nested shortcodes', () => {
    const input = '[vc_row][vc_column][vc_column_text]Text[/vc_column_text][/vc_column][/vc_row]';
    const tokens = tokenize(input);
    expect(tokens.length).toBeGreaterThan(5);
    expect(tokens[0].tag).toBe('vc_row');
    expect(tokens[0].type).toBe('open');
  });

  it('handles HTML content between shortcodes', () => {
    const input = '[vc_column_text]<h2>Title</h2><p>Text</p>[/vc_column_text]';
    const tokens = tokenize(input);
    const content = tokens.find((t) => t.type === 'content');
    expect(content?.content).toBe('<h2>Title</h2><p>Text</p>');
  });

  it('handles attributes without quotes', () => {
    const tokens = tokenize('[vc_row el_class=my-class]');
    expect(tokens[0].attrs?.el_class).toBe('my-class');
  });

  it('distinguishes self-closing from container shortcodes', () => {
    // vc_empty_space never has a closing tag
    // vc_single_image never has a closing tag
    // vc_row always has a closing tag
    const input = '[vc_row][vc_column][vc_empty_space height="20px"][vc_column_text]Hi[/vc_column_text][/vc_column][/vc_row]';
    const tokens = tokenize(input);
    const emptySpace = tokens.find((t) => t.tag === 'vc_empty_space');
    expect(emptySpace?.type).toBe('self-closing');
  });

  it('handles real-world CompMaster content', () => {
    const input = `[vc_row][vc_column width="1/2"][vc_empty_space height="20px"][vc_column_text]
<h2>Замена оперативной памяти</h2>
<p>Текст описания услуги.</p>
[/vc_column_text][vc_message]Оперативная память – это набор модулей.[/vc_message][/vc_column][vc_column width="1/2"][vc_empty_space height="20px"][vc_single_image image="39700" img_size="full" alignment="center"][/vc_column][/vc_row]`;
    const tokens = tokenize(input);
    expect(tokens.length).toBeGreaterThan(10);
  });
});
```

**Step 3: Run tests to verify they fail**

Run: `npx vitest run cli/src/parser/__tests__/tokenizer.test.ts`
Expected: FAIL - module not found

**Step 4: Implement tokenizer**

```typescript
// cli/src/parser/tokenizer.ts
import type { Token } from './types';

// Shortcodes that never have closing tags
const SELF_CLOSING_TAGS = new Set([
  'vc_empty_space',
  'vc_single_image',
  'vc_separator',
  'vc_text_separator',
  'vc_icon',
  'vc_video',
  'vc_basic_grid',
  'vc_masonry_grid',
  'vc_btn',
  'vc_progress_bar',
  'vc_gitem_post_title',
  'vc_gitem_post_excerpt',
  'vc_gitem_image',
]);

const SHORTCODE_REGEX = /\[(\/?)([\w-]+)((?:\s+[\w-]+(?:="[^"]*"|=\S+)?)*)\s*\]/g;

function parseAttrs(attrString: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const attrRegex = /([\w-]+)(?:="([^"]*)"|(=\S+))?/g;
  let match: RegExpExecArray | null;

  while ((match = attrRegex.exec(attrString)) !== null) {
    const key = match[1];
    const value = match[2] ?? match[3]?.slice(1) ?? '';
    attrs[key] = value;
  }

  return attrs;
}

export function tokenize(input: string): Token[] {
  const tokens: Token[] = [];
  let lastIndex = 0;

  let match: RegExpExecArray | null;
  SHORTCODE_REGEX.lastIndex = 0;

  while ((match = SHORTCODE_REGEX.exec(input)) !== null) {
    // Content between shortcodes
    if (match.index > lastIndex) {
      const content = input.slice(lastIndex, match.index);
      if (content.trim()) {
        tokens.push({
          type: 'content',
          content,
          position: lastIndex,
        });
      }
    }

    const isClosing = match[1] === '/';
    const tag = match[2];
    const attrString = match[3] || '';

    if (isClosing) {
      tokens.push({
        type: 'close',
        tag,
        position: match.index,
      });
    } else if (SELF_CLOSING_TAGS.has(tag)) {
      tokens.push({
        type: 'self-closing',
        tag,
        attrs: parseAttrs(attrString),
        position: match.index,
      });
    } else {
      tokens.push({
        type: 'open',
        tag,
        attrs: parseAttrs(attrString),
        position: match.index,
      });
    }

    lastIndex = match.index + match[0].length;
  }

  // Trailing content
  if (lastIndex < input.length) {
    const content = input.slice(lastIndex);
    if (content.trim()) {
      tokens.push({
        type: 'content',
        content,
        position: lastIndex,
      });
    }
  }

  return tokens;
}
```

**Step 5: Run tokenizer tests**

Run: `npx vitest run cli/src/parser/__tests__/tokenizer.test.ts`
Expected: All PASS

**Step 6: Write failing tests for AST builder**

```typescript
// cli/src/parser/__tests__/ast-builder.test.ts
import { describe, it, expect } from 'vitest';
import { buildAST } from '../ast-builder';
import { tokenize } from '../tokenizer';

describe('buildAST', () => {
  it('builds a flat single-node tree', () => {
    const tokens = tokenize('[vc_column_text]Hello[/vc_column_text]');
    const ast = buildAST(tokens);
    expect(ast).toHaveLength(1);
    expect(ast[0].tag).toBe('vc_column_text');
    expect(ast[0].content).toBe('Hello');
    expect(ast[0].children).toHaveLength(0);
  });

  it('builds nested tree from row/column/text', () => {
    const tokens = tokenize('[vc_row][vc_column][vc_column_text]Hi[/vc_column_text][/vc_column][/vc_row]');
    const ast = buildAST(tokens);
    expect(ast).toHaveLength(1);
    expect(ast[0].tag).toBe('vc_row');
    expect(ast[0].children).toHaveLength(1);
    expect(ast[0].children[0].tag).toBe('vc_column');
    expect(ast[0].children[0].children).toHaveLength(1);
    expect(ast[0].children[0].children[0].tag).toBe('vc_column_text');
    expect(ast[0].children[0].children[0].content).toBe('Hi');
  });

  it('handles multiple columns in a row', () => {
    const tokens = tokenize(
      '[vc_row][vc_column width="1/2"][vc_column_text]Left[/vc_column_text][/vc_column][vc_column width="1/2"][vc_column_text]Right[/vc_column_text][/vc_column][/vc_row]',
    );
    const ast = buildAST(tokens);
    expect(ast[0].children).toHaveLength(2);
    expect(ast[0].children[0].attrs.width).toBe('1/2');
    expect(ast[0].children[1].attrs.width).toBe('1/2');
  });

  it('handles self-closing tags as children', () => {
    const tokens = tokenize(
      '[vc_row][vc_column][vc_empty_space height="20px"][vc_single_image image="123" img_size="full"][/vc_column][/vc_row]',
    );
    const ast = buildAST(tokens);
    const col = ast[0].children[0];
    expect(col.children).toHaveLength(2);
    expect(col.children[0].tag).toBe('vc_empty_space');
    expect(col.children[0].attrs.height).toBe('20px');
    expect(col.children[1].tag).toBe('vc_single_image');
  });

  it('handles vc_row_inner nesting', () => {
    const tokens = tokenize(
      '[vc_row][vc_column][vc_row_inner][vc_column_inner width="1/2"][vc_column_text]Inner[/vc_column_text][/vc_column_inner][/vc_row_inner][/vc_column][/vc_row]',
    );
    const ast = buildAST(tokens);
    const inner = ast[0].children[0].children[0];
    expect(inner.tag).toBe('vc_row_inner');
    expect(inner.children[0].tag).toBe('vc_column_inner');
  });

  it('handles multiple sequential rows', () => {
    const tokens = tokenize(
      '[vc_row][vc_column][vc_column_text]Row1[/vc_column_text][/vc_column][/vc_row][vc_row][vc_column][vc_column_text]Row2[/vc_column_text][/vc_column][/vc_row]',
    );
    const ast = buildAST(tokens);
    expect(ast).toHaveLength(2);
    expect(ast[0].tag).toBe('vc_row');
    expect(ast[1].tag).toBe('vc_row');
  });
});
```

**Step 7: Run AST builder tests to verify they fail**

Run: `npx vitest run cli/src/parser/__tests__/ast-builder.test.ts`
Expected: FAIL - module not found

**Step 8: Implement AST builder**

```typescript
// cli/src/parser/ast-builder.ts
import type { Token, VCNode } from './types';

export function buildAST(tokens: Token[]): VCNode[] {
  const roots: VCNode[] = [];
  const stack: VCNode[] = [];
  let i = 0;

  while (i < tokens.length) {
    const token = tokens[i];

    if (token.type === 'open') {
      const node: VCNode = {
        tag: token.tag!,
        attrs: token.attrs || {},
        children: [],
        content: '',
      };

      // Collect content tokens until we hit a nested shortcode or close
      let contentParts: string[] = [];
      let j = i + 1;
      while (j < tokens.length && tokens[j].type === 'content') {
        contentParts.push(tokens[j].content!);
        j++;
      }
      if (contentParts.length > 0) {
        node.content = contentParts.join('');
        i = j - 1; // will be incremented at end of loop
      }

      if (stack.length > 0) {
        stack[stack.length - 1].children.push(node);
      } else {
        roots.push(node);
      }
      stack.push(node);
    } else if (token.type === 'close') {
      // Pop the stack - content was already collected during 'open'
      if (stack.length > 0 && stack[stack.length - 1].tag === token.tag) {
        stack.pop();
      }
    } else if (token.type === 'self-closing') {
      const node: VCNode = {
        tag: token.tag!,
        attrs: token.attrs || {},
        children: [],
        content: '',
      };
      if (stack.length > 0) {
        stack[stack.length - 1].children.push(node);
      } else {
        roots.push(node);
      }
    } else if (token.type === 'content') {
      // Content not inside a shortcode - append to current node or ignore
      if (stack.length > 0) {
        const current = stack[stack.length - 1];
        current.content += (current.content ? '' : '') + token.content!;
      }
    }

    i++;
  }

  return roots;
}
```

**Step 9: Create parser index**

```typescript
// cli/src/parser/index.ts
export { tokenize } from './tokenizer';
export { buildAST } from './ast-builder';
export type { VCNode, Token } from './types';
```

**Step 10: Run all parser tests**

Run: `npx vitest run cli/src/parser/__tests__/`
Expected: All PASS

**Step 11: Commit**

```
feat: add VC shortcode parser with tokenizer and AST builder
```

---

## Task 3: Structural Fingerprinter

**Files:**
- Create: `cli/src/fingerprint/fingerprint.ts`
- Create: `cli/src/fingerprint/index.ts`
- Test: `cli/src/fingerprint/__tests__/fingerprint.test.ts`

**Step 1: Write failing tests**

```typescript
// cli/src/fingerprint/__tests__/fingerprint.test.ts
import { describe, it, expect } from 'vitest';
import { fingerprint, shortTag } from '../fingerprint';
import { tokenize, buildAST } from '../../parser';

describe('shortTag', () => {
  it('strips vc_ prefix', () => {
    expect(shortTag('vc_row')).toBe('row');
    expect(shortTag('vc_column_text')).toBe('text');
    expect(shortTag('vc_single_image')).toBe('img');
    expect(shortTag('vc_empty_space')).toBe('space');
    expect(shortTag('vc_message')).toBe('msg');
  });

  it('strips vc_tta_ prefix', () => {
    expect(shortTag('vc_tta_accordion')).toBe('accordion');
    expect(shortTag('vc_tta_section')).toBe('section');
  });

  it('handles ultimate addons', () => {
    expect(shortTag('ultimate_icon_list')).toBe('ult_iconlist');
  });
});

describe('fingerprint', () => {
  it('produces identical fingerprints for same structure, different content', () => {
    const ast1 = buildAST(tokenize('[vc_row][vc_column width="1/2"][vc_column_text]Hello[/vc_column_text][/vc_column][vc_column width="1/2"][vc_single_image image="1"][/vc_column][/vc_row]'));
    const ast2 = buildAST(tokenize('[vc_row][vc_column width="1/2"][vc_column_text]Goodbye[/vc_column_text][/vc_column][vc_column width="1/2"][vc_single_image image="999"][/vc_column][/vc_row]'));

    expect(fingerprint(ast1)).toBe(fingerprint(ast2));
  });

  it('produces different fingerprints for different structures', () => {
    const ast1 = buildAST(tokenize('[vc_row][vc_column][vc_column_text]Text[/vc_column_text][/vc_column][/vc_row]'));
    const ast2 = buildAST(tokenize('[vc_row][vc_column width="1/2"][vc_column_text]Text[/vc_column_text][/vc_column][vc_column width="1/2"][vc_single_image image="1"][/vc_column][/vc_row]'));

    expect(fingerprint(ast1)).not.toBe(fingerprint(ast2));
  });

  it('includes column widths in fingerprint', () => {
    const ast1 = buildAST(tokenize('[vc_row][vc_column width="1/3"][vc_column_text]A[/vc_column_text][/vc_column][vc_column width="2/3"][vc_column_text]B[/vc_column_text][/vc_column][/vc_row]'));
    const ast2 = buildAST(tokenize('[vc_row][vc_column width="1/2"][vc_column_text]A[/vc_column_text][/vc_column][vc_column width="1/2"][vc_column_text]B[/vc_column_text][/vc_column][/vc_row]'));

    expect(fingerprint(ast1)).not.toBe(fingerprint(ast2));
  });

  it('handles multiple root rows', () => {
    const ast = buildAST(tokenize('[vc_row][vc_column][vc_column_text]A[/vc_column_text][/vc_column][/vc_row][vc_row][vc_column][vc_message]B[/vc_message][/vc_column][/vc_row]'));
    const fp = fingerprint(ast);
    expect(fp).toContain('row');
    expect(fp).toContain('msg');
  });
});
```

**Step 2: Run tests to verify failure**

Run: `npx vitest run cli/src/fingerprint/__tests__/fingerprint.test.ts`
Expected: FAIL

**Step 3: Implement fingerprinter**

```typescript
// cli/src/fingerprint/fingerprint.ts
import type { VCNode } from '../parser/types';
import { createHash } from 'node:crypto';

const TAG_MAP: Record<string, string> = {
  vc_row: 'row',
  vc_row_inner: 'row_in',
  vc_column: 'col',
  vc_column_inner: 'col_in',
  vc_section: 'sect',
  vc_column_text: 'text',
  vc_single_image: 'img',
  vc_custom_heading: 'heading',
  vc_raw_html: 'raw',
  vc_raw_js: 'rawjs',
  vc_video: 'video',
  vc_message: 'msg',
  vc_btn: 'btn',
  vc_icon: 'icon',
  vc_toggle: 'toggle',
  vc_tta_accordion: 'accordion',
  vc_tta_tabs: 'tabs',
  vc_tta_tour: 'tour',
  vc_tta_section: 'section',
  vc_accordion: 'accordion',
  vc_accordion_tab: 'section',
  vc_tabs: 'tabs',
  vc_tab: 'section',
  vc_empty_space: 'space',
  vc_separator: 'sep',
  vc_text_separator: 'textsep',
  vc_progress_bar: 'progress',
  vc_basic_grid: 'grid',
  vc_masonry_grid: 'mgrid',
  ultimate_icon_list: 'ult_iconlist',
  ultimate_icon_list_item: 'ult_iconitem',
  ultimate_carousel: 'ult_carousel',
  dt_portfolio: 'dt_portfolio',
  dt_testimonials: 'dt_testimonials',
  dt_list: 'dt_list',
  dt_list_item: 'dt_listitem',
};

export function shortTag(tag: string): string {
  return TAG_MAP[tag] ?? tag.replace(/^(vc_|dt_|ultimate_)/, '');
}

function fingerprintNode(node: VCNode): string {
  const tag = shortTag(node.tag);
  const width = node.attrs.width || 'full';
  const childPrints = node.children.map(fingerprintNode).join('|');

  const base = tag === 'col' || tag === 'col_in' ? `${tag}:${width}` : tag;
  return childPrints ? `${base}>${childPrints}` : base;
}

export function fingerprint(ast: VCNode[]): string {
  const structural = ast.map(fingerprintNode).join('||');
  // Return a short hash for storage/comparison
  return createHash('sha256').update(structural).digest('hex').slice(0, 16);
}

export function fingerprintReadable(ast: VCNode[]): string {
  return ast.map(fingerprintNode).join('||');
}
```

```typescript
// cli/src/fingerprint/index.ts
export { fingerprint, fingerprintReadable, shortTag } from './fingerprint';
```

**Step 4: Run tests**

Run: `npx vitest run cli/src/fingerprint/__tests__/fingerprint.test.ts`
Expected: All PASS

**Step 5: Commit**

```
feat: add structural fingerprinter for pattern grouping
```

---

## Task 4: WordPress DB Connection & Config Discovery

**Files:**
- Create: `cli/src/db/wp-config-parser.ts`
- Create: `cli/src/db/mysql-client.ts`
- Create: `cli/src/db/index.ts`
- Create: `.env.example`
- Test: `cli/src/db/__tests__/wp-config-parser.test.ts`

**Step 1: Write failing tests for wp-config parser**

```typescript
// cli/src/db/__tests__/wp-config-parser.test.ts
import { describe, it, expect } from 'vitest';
import { parseWPConfig } from '../wp-config-parser';

describe('parseWPConfig', () => {
  it('parses standard wp-config.php defines', () => {
    const content = `
<?php
define( 'DB_NAME', 'my_database' );
define( 'DB_USER', 'my_user' );
define( 'DB_PASSWORD', 'my_pass' );
define( 'DB_HOST', 'localhost' );
define( 'DB_CHARSET', 'utf8mb4' );
$table_prefix = 'wp_';
`;
    const config = parseWPConfig(content);
    expect(config.DB_NAME).toBe('my_database');
    expect(config.DB_USER).toBe('my_user');
    expect(config.DB_PASSWORD).toBe('my_pass');
    expect(config.DB_HOST).toBe('localhost');
    expect(config.DB_CHARSET).toBe('utf8mb4');
    expect(config.table_prefix).toBe('wp_');
  });

  it('handles single-quoted defines', () => {
    const content = `
define('DB_NAME', 'test_db');
define('DB_USER', 'root');
define('DB_PASSWORD', '');
define('DB_HOST', '127.0.0.1');
$table_prefix = 'test_';
`;
    const config = parseWPConfig(content);
    expect(config.DB_NAME).toBe('test_db');
    expect(config.DB_PASSWORD).toBe('');
    expect(config.table_prefix).toBe('test_');
  });

  it('handles double-quoted defines', () => {
    const content = `
define("DB_NAME", "prod_db");
define("DB_USER", "admin");
define("DB_PASSWORD", "s3cr3t");
define("DB_HOST", "db.server.com:3307");
$table_prefix = "cms_";
`;
    const config = parseWPConfig(content);
    expect(config.DB_NAME).toBe('prod_db');
    expect(config.DB_HOST).toBe('db.server.com:3307');
    expect(config.table_prefix).toBe('cms_');
  });

  it('throws on missing required fields', () => {
    const content = `define('DB_NAME', 'test');`;
    expect(() => parseWPConfig(content)).toThrow();
  });
});
```

**Step 2: Run tests to verify failure**

Run: `npx vitest run cli/src/db/__tests__/wp-config-parser.test.ts`
Expected: FAIL

**Step 3: Implement wp-config parser**

```typescript
// cli/src/db/wp-config-parser.ts
export interface WPConfig {
  DB_NAME: string;
  DB_USER: string;
  DB_PASSWORD: string;
  DB_HOST: string;
  DB_CHARSET: string;
  table_prefix: string;
}

export function parseWPConfig(content: string): WPConfig {
  const defines: Record<string, string> = {};

  // Match define('KEY', 'VALUE') or define("KEY", "VALUE") with optional spaces
  const defineRegex = /define\s*\(\s*['"](\w+)['"]\s*,\s*['"](.*?)['"]\s*\)/g;
  let match: RegExpExecArray | null;
  while ((match = defineRegex.exec(content)) !== null) {
    defines[match[1]] = match[2];
  }

  // Match $table_prefix = 'value';
  const prefixMatch = content.match(/\$table_prefix\s*=\s*['"](.*?)['"]/);
  const table_prefix = prefixMatch?.[1] ?? 'wp_';

  const required = ['DB_NAME', 'DB_USER', 'DB_HOST'];
  for (const key of required) {
    if (!(key in defines)) {
      throw new Error(`Missing required define: ${key} in wp-config.php`);
    }
  }

  return {
    DB_NAME: defines.DB_NAME,
    DB_USER: defines.DB_USER,
    DB_PASSWORD: defines.DB_PASSWORD ?? '',
    DB_HOST: defines.DB_HOST,
    DB_CHARSET: defines.DB_CHARSET ?? 'utf8mb4',
    table_prefix,
  };
}
```

**Step 4: Implement MySQL client with auto-discovery**

```typescript
// cli/src/db/mysql-client.ts
import mysql from 'mysql2/promise';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { config as loadEnv } from 'dotenv';
import { parseWPConfig, type WPConfig } from './wp-config-parser';

export interface DBConfig {
  host: string;
  port: number;
  user: string;
  password: string;
  database: string;
  table_prefix: string;
}

export function discoverConfig(wpRoot?: string): DBConfig {
  // Priority 1: .env in vc2gut root
  const envPath = resolve(process.cwd(), '.env');
  if (existsSync(envPath)) {
    loadEnv({ path: envPath });
  }

  // Check for connection string
  if (process.env.WP_DATABASE_URL) {
    const url = new URL(process.env.WP_DATABASE_URL);
    return {
      host: url.hostname,
      port: parseInt(url.port) || 3306,
      user: url.username,
      password: url.password,
      database: url.pathname.slice(1),
      table_prefix: process.env.WP_TABLE_PREFIX ?? 'wp_',
    };
  }

  // Check for individual env vars
  if (process.env.WP_DB_NAME) {
    return {
      host: process.env.WP_DB_HOST ?? 'localhost',
      port: parseInt(process.env.WP_DB_PORT ?? '3306'),
      user: process.env.WP_DB_USER ?? 'root',
      password: process.env.WP_DB_PASSWORD ?? '',
      database: process.env.WP_DB_NAME,
      table_prefix: process.env.WP_TABLE_PREFIX ?? 'wp_',
    };
  }

  // Priority 2: Auto-discover from wp-config.php
  const searchPaths = wpRoot
    ? [resolve(wpRoot, 'wp-config.php'), resolve(wpRoot, '..', 'wp-config.php')]
    : [
        resolve(process.cwd(), '..', 'wp-config.php'),
        resolve(process.cwd(), '..', '..', 'wp-config.php'),
      ];

  for (const configPath of searchPaths) {
    if (existsSync(configPath)) {
      const content = readFileSync(configPath, 'utf-8');
      const wpConfig = parseWPConfig(content);
      const [host, port] = wpConfig.DB_HOST.includes(':')
        ? wpConfig.DB_HOST.split(':')
        : [wpConfig.DB_HOST, '3306'];

      return {
        host,
        port: parseInt(port),
        user: wpConfig.DB_USER,
        password: wpConfig.DB_PASSWORD,
        database: wpConfig.DB_NAME,
        table_prefix: wpConfig.table_prefix,
      };
    }
  }

  throw new Error(
    'Cannot find WordPress database config.\n' +
      'Either:\n' +
      '  1. Run vc2gut from a WordPress project directory\n' +
      '  2. Create .env with WP_DB_NAME, WP_DB_USER, etc.\n' +
      '  3. Set WP_DATABASE_URL in .env',
  );
}

export async function createConnection(config: DBConfig) {
  return mysql.createPool({
    host: config.host,
    port: config.port,
    user: config.user,
    password: config.password,
    database: config.database,
    waitForConnections: true,
    connectionLimit: 5,
  });
}
```

```typescript
// cli/src/db/index.ts
export { discoverConfig, createConnection, type DBConfig } from './mysql-client';
export { parseWPConfig, type WPConfig } from './wp-config-parser';
```

**Step 5: Create .env.example**

```env
# WordPress Database Connection
# Option 1: Individual values
WP_DB_HOST=127.0.0.1
WP_DB_PORT=3306
WP_DB_NAME=wordpress
WP_DB_USER=root
WP_DB_PASSWORD=
WP_TABLE_PREFIX=wp_

# Option 2: Connection string (overrides individual values)
# WP_DATABASE_URL=mysql://root:password@127.0.0.1:3306/wordpress

# Option 3: Auto-discovery (default)
# If neither is set, vc2gut will look for wp-config.php
# in parent directories automatically.
```

**Step 6: Run all tests**

Run: `npx vitest run cli/src/db/__tests__/`
Expected: All PASS

**Step 7: Commit**

```
feat: add WP config auto-discovery and MySQL client
```

---

## Task 5: SQLite App Database

**Files:**
- Create: `cli/src/db/app-db.ts`
- Create: `cli/src/db/schema.sql`
- Test: `cli/src/db/__tests__/app-db.test.ts`

**Step 1: Write failing tests**

```typescript
// cli/src/db/__tests__/app-db.test.ts
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { AppDB } from '../app-db';
import { unlinkSync } from 'node:fs';

const TEST_DB = ':memory:';

describe('AppDB', () => {
  let db: AppDB;

  beforeEach(() => {
    db = new AppDB(TEST_DB);
  });

  afterEach(() => {
    db.close();
  });

  it('initializes schema on creation', () => {
    const tables = db.listTables();
    expect(tables).toContain('patterns');
    expect(tables).toContain('posts');
    expect(tables).toContain('sessions');
    expect(tables).toContain('settings');
  });

  it('has default settings', () => {
    expect(db.getSetting('theme')).toBe('dark');
    expect(db.getSetting('locale')).toBe('en');
  });

  it('can update settings', () => {
    db.setSetting('theme', 'light');
    expect(db.getSetting('theme')).toBe('light');
  });

  it('can insert and retrieve a pattern', () => {
    const id = db.upsertPattern('abc123', 3);
    const pattern = db.getPattern('abc123');
    expect(pattern).toBeDefined();
    expect(pattern!.fingerprint).toBe('abc123');
    expect(pattern!.post_count).toBe(3);
  });

  it('can insert and retrieve a post', () => {
    const patternId = db.upsertPattern('fp1', 1);
    db.upsertPost({
      post_id: 100,
      post_type: 'page',
      lang: 'uk',
      translation_pair_id: 200,
      pattern_id: patternId,
      fingerprint: 'fp1',
      original_content: '[vc_row]...[/vc_row]',
      converted_content: '<!-- wp:paragraph --><p>...</p><!-- /wp:paragraph -->',
    });

    const post = db.getPost(100);
    expect(post).toBeDefined();
    expect(post!.post_type).toBe('page');
    expect(post!.lang).toBe('uk');
    expect(post!.status).toBe('pending');
  });

  it('can update post status', () => {
    const patternId = db.upsertPattern('fp1', 1);
    db.upsertPost({
      post_id: 100,
      post_type: 'page',
      lang: 'uk',
      pattern_id: patternId,
      fingerprint: 'fp1',
      original_content: 'test',
      converted_content: 'test',
    });

    db.updatePostStatus(100, 'accepted');
    const post = db.getPost(100);
    expect(post!.status).toBe('accepted');
    expect(post!.accepted_at).toBeDefined();
  });

  it('can get posts by pattern', () => {
    const patternId = db.upsertPattern('fp1', 2);
    db.upsertPost({ post_id: 1, post_type: 'page', lang: 'uk', pattern_id: patternId, fingerprint: 'fp1', original_content: 'a', converted_content: 'b' });
    db.upsertPost({ post_id: 2, post_type: 'page', lang: 'ru', pattern_id: patternId, fingerprint: 'fp1', original_content: 'c', converted_content: 'd' });

    const posts = db.getPostsByPattern(patternId);
    expect(posts).toHaveLength(2);
  });

  it('can get stats', () => {
    const patternId = db.upsertPattern('fp1', 2);
    db.upsertPost({ post_id: 1, post_type: 'page', lang: 'uk', pattern_id: patternId, fingerprint: 'fp1', original_content: 'a', converted_content: 'b' });
    db.upsertPost({ post_id: 2, post_type: 'page', lang: 'ru', pattern_id: patternId, fingerprint: 'fp1', original_content: 'c', converted_content: 'd' });
    db.updatePostStatus(1, 'accepted');

    const stats = db.getStats();
    expect(stats.total).toBe(2);
    expect(stats.pending).toBe(1);
    expect(stats.accepted).toBe(1);
  });
});
```

**Step 2: Run tests to verify failure**

Run: `npx vitest run cli/src/db/__tests__/app-db.test.ts`
Expected: FAIL

**Step 3: Implement AppDB class**

This is a larger implementation. Create `cli/src/db/app-db.ts` with:
- Constructor that initializes SQLite and runs schema migrations
- CRUD methods for patterns, posts, sessions, settings
- Stats queries
- Transaction support for batch operations

Key methods: `upsertPattern()`, `upsertPost()`, `updatePostStatus()`, `getPostsByPattern()`, `getStats()`, `getSetting()`, `setSetting()`, `listTables()`, `close()`

Reference the schema from design doc Section 8.1.

**Step 4: Run tests**

Run: `npx vitest run cli/src/db/__tests__/app-db.test.ts`
Expected: All PASS

**Step 5: Commit**

```
feat: add SQLite app database with schema and CRUD operations
```

---

## Task 6: WordPress Data Queries

**Files:**
- Create: `cli/src/db/wp-queries.ts`
- Test: `cli/src/db/__tests__/wp-queries.test.ts` (integration test, skipped in CI)

**Step 1: Implement WP query functions**

```typescript
// cli/src/db/wp-queries.ts
import type { Pool } from 'mysql2/promise';

export interface WPPost {
  ID: number;
  post_title: string;
  post_content: string;
  post_type: string;
  post_status: string;
}

export async function getVCPosts(pool: Pool, prefix: string): Promise<WPPost[]> {
  const [rows] = await pool.query<any[]>(
    `SELECT ID, post_title, post_content, post_type, post_status
     FROM ${prefix}posts
     WHERE post_content LIKE '%[vc_%'
       AND post_status = 'publish'
     ORDER BY post_type, ID`,
  );
  return rows;
}

export async function getPostMeta(pool: Pool, prefix: string, postId: number, key: string): Promise<string | null> {
  const [rows] = await pool.query<any[]>(
    `SELECT meta_value FROM ${prefix}postmeta WHERE post_id = ? AND meta_key = ? LIMIT 1`,
    [postId, key],
  );
  return rows.length > 0 ? rows[0].meta_value : null;
}

export async function getPostLanguage(pool: Pool, prefix: string, postId: number): Promise<string | null> {
  const [rows] = await pool.query<any[]>(
    `SELECT t.slug FROM ${prefix}term_relationships tr
     JOIN ${prefix}term_taxonomy tt ON tr.term_taxonomy_id = tt.term_taxonomy_id
     JOIN ${prefix}terms t ON tt.term_id = t.term_id
     WHERE tt.taxonomy = 'language' AND tr.object_id = ?`,
    [postId],
  );
  return rows.length > 0 ? rows[0].slug : null;
}

export async function getTranslationPairId(pool: Pool, prefix: string, postId: number): Promise<number | null> {
  // Polylang stores translations via shared term in 'post_translations' taxonomy
  // Each translation group shares the same term, the term's description is a PHP serialized array
  const [rows] = await pool.query<any[]>(
    `SELECT tt.description
     FROM ${prefix}term_relationships tr
     JOIN ${prefix}term_taxonomy tt ON tr.term_taxonomy_id = tt.term_taxonomy_id
     WHERE tt.taxonomy = 'post_translations' AND tr.object_id = ?`,
    [postId],
  );

  if (rows.length === 0) return null;

  // Parse PHP serialized array to find other language post ID
  const desc: string = rows[0].description;
  const idMatches = [...desc.matchAll(/i:(\d+)/g)];
  for (const m of idMatches) {
    const id = parseInt(m[1]);
    if (id !== postId && id > 0) return id;
  }
  return null;
}

export async function saveConvertedContent(
  pool: Pool,
  prefix: string,
  postId: number,
  gutenbergContent: string,
  originalContent: string,
): Promise<void> {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    // Backup original content
    await conn.query(
      `INSERT INTO ${prefix}postmeta (post_id, meta_key, meta_value)
       VALUES (?, '_vc_original_content', ?)
       ON DUPLICATE KEY UPDATE meta_value = VALUES(meta_value)`,
      [postId, originalContent],
    );

    // Update post content
    await conn.query(
      `UPDATE ${prefix}posts SET post_content = ? WHERE ID = ?`,
      [gutenbergContent, postId],
    );

    // Add migration metadata
    await conn.query(
      `INSERT INTO ${prefix}postmeta (post_id, meta_key, meta_value)
       VALUES (?, '_vc2gut_status', 'converted')
       ON DUPLICATE KEY UPDATE meta_value = 'converted'`,
      [postId],
    );
    await conn.query(
      `INSERT INTO ${prefix}postmeta (post_id, meta_key, meta_value)
       VALUES (?, '_vc2gut_converted_at', NOW())
       ON DUPLICATE KEY UPDATE meta_value = NOW()`,
      [postId],
    );

    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}
```

**Step 2: Write integration test (conditionally skipped)**

```typescript
// cli/src/db/__tests__/wp-queries.test.ts
import { describe, it, expect } from 'vitest';

// These tests require a live MySQL connection
// Run manually with: WP_DB_NAME=... npx vitest run cli/src/db/__tests__/wp-queries.test.ts
const SKIP = !process.env.WP_DB_NAME;

describe.skipIf(SKIP)('wp-queries (integration)', () => {
  it('placeholder for manual integration tests', () => {
    expect(true).toBe(true);
  });
});
```

**Step 3: Commit**

```
feat: add WordPress data queries with Polylang support
```

---

## Task 7: Gutenberg Block Serializer

**Files:**
- Create: `cli/src/converter/gutenberg-serializer.ts`
- Create: `cli/src/converter/html-splitter.ts`
- Create: `cli/src/converter/index.ts`
- Test: `cli/src/converter/__tests__/gutenberg-serializer.test.ts`
- Test: `cli/src/converter/__tests__/html-splitter.test.ts`

**Step 1: Write failing tests for Gutenberg serializer**

```typescript
// cli/src/converter/__tests__/gutenberg-serializer.test.ts
import { describe, it, expect } from 'vitest';
import { serializeParagraph, serializeHeading, serializeColumns, serializeColumn, serializeImage, serializeSeparator, serializeList, serializeButton, serializeEmbed } from '../gutenberg-serializer';

describe('gutenberg-serializer', () => {
  it('serializes a paragraph', () => {
    const result = serializeParagraph('Hello world');
    expect(result).toBe('<!-- wp:paragraph -->\n<p>Hello world</p>\n<!-- /wp:paragraph -->');
  });

  it('serializes a paragraph with CSS class', () => {
    const result = serializeParagraph('Alert text', { className: 'vc-legacy-message vc-legacy-message--info' });
    expect(result).toContain('"className":"vc-legacy-message vc-legacy-message--info"');
    expect(result).toContain('class="vc-legacy-message vc-legacy-message--info"');
  });

  it('serializes a heading', () => {
    const result = serializeHeading('Title', 2);
    expect(result).toBe('<!-- wp:heading {"level":2} -->\n<h2 class="wp-block-heading">Title</h2>\n<!-- /wp:heading -->');
  });

  it('serializes columns with widths', () => {
    const col1 = serializeColumn('<!-- wp:paragraph -->\n<p>Left</p>\n<!-- /wp:paragraph -->', '50');
    const col2 = serializeColumn('<!-- wp:paragraph -->\n<p>Right</p>\n<!-- /wp:paragraph -->', '50');
    const result = serializeColumns([col1, col2]);
    expect(result).toContain('wp:columns');
    expect(result).toContain('wp:column');
    expect(result).toContain('"width":"50"');
  });

  it('serializes an image', () => {
    const result = serializeImage({ id: 123, url: 'https://example.com/img.jpg', alt: 'Test' });
    expect(result).toContain('wp:image');
    expect(result).toContain('"id":123');
  });

  it('serializes a separator', () => {
    const result = serializeSeparator();
    expect(result).toContain('wp:separator');
  });

  it('serializes a list', () => {
    const result = serializeList(['Item 1', 'Item 2'], { className: 'vc-legacy-nav-table' });
    expect(result).toContain('wp:list');
    expect(result).toContain('vc-legacy-nav-table');
  });

  it('serializes a button', () => {
    const result = serializeButton('Click me', 'https://example.com');
    expect(result).toContain('wp:button');
    expect(result).toContain('Click me');
  });
});
```

**Step 2: Write failing tests for HTML splitter**

```typescript
// cli/src/converter/__tests__/html-splitter.test.ts
import { describe, it, expect } from 'vitest';
import { splitHTMLToBlocks } from '../html-splitter';

describe('splitHTMLToBlocks', () => {
  it('splits heading + paragraph', () => {
    const blocks = splitHTMLToBlocks('<h2>Title</h2><p>Text here</p>');
    expect(blocks).toHaveLength(2);
    expect(blocks[0]).toContain('wp:heading');
    expect(blocks[1]).toContain('wp:paragraph');
  });

  it('splits multiple paragraphs', () => {
    const blocks = splitHTMLToBlocks('<p>First</p><p>Second</p><p>Third</p>');
    expect(blocks).toHaveLength(3);
    blocks.forEach((b) => expect(b).toContain('wp:paragraph'));
  });

  it('handles unordered list', () => {
    const blocks = splitHTMLToBlocks('<ul><li>A</li><li>B</li></ul>');
    expect(blocks).toHaveLength(1);
    expect(blocks[0]).toContain('wp:list');
  });

  it('handles ordered list', () => {
    const blocks = splitHTMLToBlocks('<ol><li>1</li><li>2</li></ol>');
    expect(blocks).toHaveLength(1);
    expect(blocks[0]).toContain('wp:list');
    expect(blocks[0]).toContain('"ordered":true');
  });

  it('converts table_offer to list with marker class', () => {
    const html = `<table class="table_offer"><tbody>
      <tr><th>Header</th></tr>
      <tr><td><a href="/page1">Link 1</a><p class="description">Desc</p></td></tr>
      <tr><td><a href="/page2">Link 2</a></td></tr>
    </tbody></table>`;
    const blocks = splitHTMLToBlocks(html);
    expect(blocks).toHaveLength(1);
    expect(blocks[0]).toContain('vc-legacy-nav-table');
  });

  it('handles plain text without tags', () => {
    const blocks = splitHTMLToBlocks('Just some text without tags');
    expect(blocks).toHaveLength(1);
    expect(blocks[0]).toContain('wp:paragraph');
  });

  it('handles mixed content', () => {
    const html = '<h2>Title</h2><p>Intro text</p><ul><li>Item</li></ul><p>More text</p>';
    const blocks = splitHTMLToBlocks(html);
    expect(blocks).toHaveLength(4);
  });

  it('handles h1-h6 levels', () => {
    const blocks = splitHTMLToBlocks('<h3>H3 Title</h3>');
    expect(blocks[0]).toContain('"level":3');
  });
});
```

**Step 3: Run tests to verify failure**

Run: `npx vitest run cli/src/converter/__tests__/`
Expected: FAIL

**Step 4: Implement gutenberg-serializer.ts**

Each function generates valid Gutenberg block markup (HTML comments + inner HTML). Reference: https://developer.wordpress.org/block-editor/reference-guides/block-api/block-edit-save/

**Step 5: Implement html-splitter.ts**

Parse HTML string into block-level elements, then map each to the appropriate Gutenberg serializer. Use a simple regex/DOM approach (no heavy HTML parser needed - content is well-formed from WP editor).

Key logic:
- Split by block-level tags: `<h[1-6]>`, `<p>`, `<ul>`, `<ol>`, `<table>`, `<blockquote>`, `<img>`
- Detect `table_offer` class → `serializeList()` with `vc-legacy-nav-table`
- Plain text → wrap in paragraph

**Step 6: Run tests**

Run: `npx vitest run cli/src/converter/__tests__/`
Expected: All PASS

**Step 7: Commit**

```
feat: add Gutenberg block serializer and HTML content splitter
```

---

## Task 8: VC-to-Gutenberg Converter

**Files:**
- Create: `cli/src/converter/vc-converter.ts`
- Create: `cli/src/converter/types.ts`
- Test: `cli/src/converter/__tests__/vc-converter.test.ts`

**Step 1: Write failing tests**

```typescript
// cli/src/converter/__tests__/vc-converter.test.ts
import { describe, it, expect } from 'vitest';
import { convertToGutenberg } from '../vc-converter';
import { tokenize, buildAST } from '../../parser';

describe('convertToGutenberg', () => {
  it('converts row with two columns to core/columns', () => {
    const ast = buildAST(tokenize(
      '[vc_row][vc_column width="1/2"][vc_column_text]<p>Left</p>[/vc_column_text][/vc_column][vc_column width="1/2"][vc_column_text]<p>Right</p>[/vc_column_text][/vc_column][/vc_row]',
    ));
    const result = convertToGutenberg(ast);
    expect(result.blocks).toContain('wp:columns');
    expect(result.blocks).toContain('wp:column');
    expect(result.blocks).toContain('Left');
    expect(result.blocks).toContain('Right');
  });

  it('unwraps single-column rows', () => {
    const ast = buildAST(tokenize(
      '[vc_row][vc_column][vc_column_text]<p>Full width</p>[/vc_column_text][/vc_column][/vc_row]',
    ));
    const result = convertToGutenberg(ast);
    expect(result.blocks).not.toContain('wp:columns');
    expect(result.blocks).toContain('wp:paragraph');
    expect(result.blocks).toContain('Full width');
  });

  it('removes vc_empty_space', () => {
    const ast = buildAST(tokenize(
      '[vc_row][vc_column][vc_empty_space height="20px"][vc_column_text]<p>Text</p>[/vc_column_text][/vc_column][/vc_row]',
    ));
    const result = convertToGutenberg(ast);
    expect(result.blocks).not.toContain('20px');
    expect(result.blocks).toContain('Text');
  });

  it('converts vc_message to paragraph with class', () => {
    const ast = buildAST(tokenize(
      '[vc_row][vc_column][vc_message message_box_color="vista_blue"]Important info[/vc_message][/vc_column][/vc_row]',
    ));
    const result = convertToGutenberg(ast);
    expect(result.blocks).toContain('vc-legacy-message--vista_blue');
    expect(result.blocks).toContain('Important info');
  });

  it('flags accordions for review', () => {
    const ast = buildAST(tokenize(
      '[vc_row][vc_column][vc_tta_accordion][vc_tta_section title="Q1"][vc_column_text]Answer 1[/vc_column_text][/vc_tta_section][/vc_tta_accordion][/vc_column][/vc_row]',
    ));
    const result = convertToGutenberg(ast);
    expect(result.flags).toHaveLength(1);
    expect(result.flags[0].type).toBe('accordion');
  });

  it('converts vc_text_separator to separator', () => {
    const ast = buildAST(tokenize(
      '[vc_row][vc_column][vc_text_separator title="Section"][/vc_column][/vc_row]',
    ));
    const result = convertToGutenberg(ast);
    expect(result.blocks).toContain('wp:separator');
  });

  it('flags images for review', () => {
    const ast = buildAST(tokenize(
      '[vc_row][vc_column][vc_single_image image="500" img_size="full"][/vc_column][/vc_row]',
    ));
    const result = convertToGutenberg(ast, { thumbnailId: 999 });
    expect(result.flags.some((f) => f.type === 'image')).toBe(true);
  });

  it('removes images matching thumbnail', () => {
    const ast = buildAST(tokenize(
      '[vc_row][vc_column][vc_single_image image="500" img_size="full"][/vc_column][/vc_row]',
    ));
    const result = convertToGutenberg(ast, { thumbnailId: 500 });
    expect(result.blocks).not.toContain('wp:image');
  });

  it('handles multiple sequential rows', () => {
    const ast = buildAST(tokenize(
      '[vc_row][vc_column][vc_column_text]<h2>Title</h2>[/vc_column_text][/vc_column][/vc_row][vc_row][vc_column][vc_column_text]<p>Body</p>[/vc_column_text][/vc_column][/vc_row]',
    ));
    const result = convertToGutenberg(ast);
    expect(result.blocks).toContain('wp:heading');
    expect(result.blocks).toContain('wp:paragraph');
  });
});
```

**Step 2: Run tests to verify failure**

Run: `npx vitest run cli/src/converter/__tests__/vc-converter.test.ts`
Expected: FAIL

**Step 3: Implement converter**

```typescript
// cli/src/converter/types.ts
export interface ConversionResult {
  blocks: string;          // Full Gutenberg markup
  flags: ConversionFlag[]; // Elements needing user decision
}

export interface ConversionFlag {
  type: 'image' | 'accordion' | 'nav_table' | 'message' | 'empty_post';
  description: string;
  data?: Record<string, unknown>;
}

export interface ConversionOptions {
  thumbnailId?: number;
}
```

```typescript
// cli/src/converter/vc-converter.ts
// Walk the AST, apply mapping rules from design doc Section 4.1
// Collect flags for reviewable elements
// Return { blocks, flags }
```

Implement all mapping rules from design doc Section 4.1. Key logic:
- `vc_row` with 1 column → unwrap
- `vc_row` with N columns → `core/columns`
- `vc_column_text` → delegate to `splitHTMLToBlocks()`
- `vc_empty_space` → skip
- `vc_message` → paragraph with class
- `vc_tta_accordion` → flag
- `vc_single_image` → check thumbnail, flag or remove
- Column width mapping: `1/2` → `50`, `1/3` → `33.33`, `2/3` → `66.66`, `1/4` → `25`, `3/4` → `75`

**Step 4: Run tests**

Run: `npx vitest run cli/src/converter/__tests__/vc-converter.test.ts`
Expected: All PASS

**Step 5: Commit**

```
feat: add VC-to-Gutenberg converter with all mapping rules
```

---

## Task 9: Express API Server

**Files:**
- Create: `cli/src/server/routes.ts`
- Create: `cli/src/server/server.ts`
- Modify: `cli/src/index.ts`

**Step 1: Implement API routes**

```
GET  /api/health          → { status, dbConnected, postCount }
GET  /api/stats           → { total, pending, accepted, rejected, patterns }
GET  /api/patterns        → [{ id, fingerprint, name, postCount, acceptedCount }]
PATCH /api/patterns/:id   → { name } → update pattern name
GET  /api/posts           → ?status=pending&pattern_id=1&lang=uk → filtered post list
GET  /api/posts/:id       → { post, originalHTML, convertedBlocks, flags, translationPair }
POST /api/posts/:id/accept → { content? } → save to WP DB, update SQLite
POST /api/posts/:id/reject → { note? } → update status in SQLite
POST /api/patterns/:id/accept → batch accept all pending in pattern
GET  /api/settings        → all settings
PATCH /api/settings       → { key, value } → update setting
POST /api/scan            → re-scan WordPress DB, refresh SQLite
```

**Step 2: Implement server startup**

```typescript
// cli/src/server/server.ts
// - discoverConfig() for MySQL
// - new AppDB() for SQLite
// - createConnection() for MySQL pool
// - Express app with cors, json middleware
// - Mount routes
// - Listen on port 3001
```

**Step 3: Update cli/src/index.ts**

```typescript
// Startup flow:
// 1. Discover WP config
// 2. Initialize SQLite
// 3. Connect MySQL
// 4. Scan posts (if first run or --scan flag)
// 5. Start Express server
// 6. Log connection info and URL
```

**Step 4: Test manually**

Run: `npm run dev:cli`
Expected: Server starts, connects to DB, logs stats

Run: `curl http://localhost:3001/api/health`
Expected: JSON response with status and post count

**Step 5: Commit**

```
feat: add Express API server with all endpoints
```

---

## Task 10: React UI Foundation (Theme + i18n + Layout)

**Files:**
- Create: `ui/src/styles/theme.css`
- Create: `ui/src/i18n/index.ts`
- Create: `ui/src/i18n/locales/en/common.json`
- Create: `ui/src/i18n/locales/en/review.json`
- Create: `ui/src/i18n/locales/en/settings.json`
- Create: `ui/src/components/Layout/Layout.tsx`
- Create: `ui/src/components/Layout/Header.tsx`
- Create: `ui/src/components/Layout/Sidebar.tsx`
- Create: `ui/src/hooks/useApi.ts`
- Modify: `ui/src/App.tsx`
- Modify: `ui/src/main.tsx`

**Step 1: Create theme CSS with dark/light variables**

Reference design doc Section 9.1 for the CSS custom properties.

**Step 2: Set up i18next**

Reference design doc Section 9.2 for locale structure and setup.

**Step 3: Create layout shell**

Three-panel layout:
- Header: app title, progress bar, theme toggle, settings gear
- Sidebar (left): review queue, pattern groups, filters
- Main content: split view (source + editor)

**Step 4: Create useApi hook**

```typescript
// Simple fetch wrapper for API calls
export function useApi<T>(endpoint: string) { ... }
export function postApi<T>(endpoint: string, data: unknown) { ... }
```

**Step 5: Wire it all together in App.tsx**

```tsx
// App.tsx
// - i18n provider
// - Theme provider (reads from API settings)
// - Layout with router or simple state machine (review / settings views)
```

**Step 6: Verify**

Run: `npm run dev` (starts both cli and ui)
Expected: Browser opens at localhost:3000, shows layout shell with dark theme, sidebar shows loading state fetching from API

**Step 7: Commit**

```
feat: add React UI foundation with theme, i18n, and layout
```

---

## Task 11: Review Queue Component

**Files:**
- Create: `ui/src/components/ReviewQueue/ReviewQueue.tsx`
- Create: `ui/src/components/ReviewQueue/PatternGroup.tsx`
- Create: `ui/src/components/ReviewQueue/PostItem.tsx`
- Create: `ui/src/components/ReviewQueue/Filters.tsx`

Implements the review queue sidebar from design doc Section 6.2:
- Pattern groups with post counts and accepted counts
- Expandable groups showing individual posts
- Status filters (All, Pending, Accepted, Rejected)
- Language filter (All, uk, ru)
- Post type filter (All, page, post)
- Click a post → loads in main content area

**Commit:**

```
feat: add review queue sidebar with pattern groups and filters
```

---

## Task 12: Source Preview Panel

**Files:**
- Create: `ui/src/components/SourcePreview/SourcePreview.tsx`
- Create: `ui/src/components/SourcePreview/FlaggedOverlay.tsx`

Left panel showing the original VC content rendered as HTML. The API provides pre-rendered HTML from the shortcode handlers. Flagged elements (images, accordions) get colored overlay badges per design doc Section 6.4.

**Commit:**

```
feat: add source preview panel with flagged element overlays
```

---

## Task 13: Gutenberg Editor Integration

**Files:**
- Create: `ui/src/components/GutenbergEditor/GutenbergEditor.tsx`
- Create: `ui/src/components/GutenbergEditor/editorSetup.ts`
- Modify: `ui/package.json` (add @automattic/isolated-block-editor)
- Create: `scripts/postinstall.js` (patch unstable API string)

This is the most complex UI task. The Isolated Block Editor needs:

1. **Install**: `@automattic/isolated-block-editor@2.29.0` + `@wordpress/block-library`
2. **Postinstall patch**: Replace the outdated unstable API confirmation string (see GitHub issue #260)
3. **Load core block styles**: Import `@wordpress/block-library/build-style/style.css`
4. **Register core blocks**: Call `registerCoreBlocks()` on init
5. **Initialize editor**: Pass converted Gutenberg markup as initial content
6. **Extract content**: On accept, get the current editor content via `onSaveContent`

Reference:
- [Isolated Block Editor README](https://github.com/Automattic/isolated-block-editor)
- [Browser standalone mode](https://github.com/Automattic/isolated-block-editor/blob/trunk/src/browser/README.md)
- [GitHub Issue #260 workaround](https://github.com/Automattic/isolated-block-editor/issues/260)

**Commit:**

```
feat: integrate Isolated Block Editor for Gutenberg editing
```

---

## Task 14: Action Bar & Accept/Reject Workflow

**Files:**
- Create: `ui/src/components/ActionBar/ActionBar.tsx`
- Create: `ui/src/components/ActionBar/AcceptDialog.tsx`
- Create: `ui/src/components/ActionBar/RejectDialog.tsx`
- Create: `ui/src/components/ActionBar/PatternAcceptDialog.tsx`

Implements the bottom action bar from design doc Section 6.3:
- Accept: saves editor content via API, shows translation pair status
- Accept Pattern: confirmation dialog showing count, batch API call
- Reject: dialog with optional note, sends to rejected list
- Prev/Next navigation

The accept flow:
1. Get current content from Gutenberg editor
2. POST to `/api/posts/:id/accept` with content
3. API saves to WordPress DB + updates SQLite
4. If translation pair has same fingerprint → auto-accept pair
5. Move to next post in queue

**Commit:**

```
feat: add action bar with accept, reject, and pattern accept workflows
```

---

## Task 15: Settings Page

**Files:**
- Create: `ui/src/components/Settings/Settings.tsx`
- Create: `ui/src/components/Settings/ConnectionStatus.tsx`
- Create: `ui/src/components/Settings/ProgressReport.tsx`

Implements the settings page from design doc Section 9.3:
- Theme toggle (dark/light)
- Language selector
- DB connection status with test button
- Conversion toggles (auto-sync translations, auto-remove featured images, backup)
- Migration progress stats
- Export report button (CSV of all posts with status)
- Reset all button (with confirmation)

**Commit:**

```
feat: add settings page with theme, connection, and progress
```

---

## Task 16: Translation Pair Auto-Sync

**Files:**
- Modify: `cli/src/server/routes.ts` (accept endpoint)
- Modify: `ui/src/components/ActionBar/ActionBar.tsx` (show pair status)

When accepting a post:
1. Look up translation pair in SQLite
2. If pair exists and fingerprints match:
   - Run converter on pair's content with same structural mapping
   - Auto-save pair's converted content to WordPress
   - Mark pair as accepted in SQLite
   - Show "Translation pair auto-synced" in UI
3. If fingerprints differ:
   - Show "Translation pair has different structure - needs separate review"
   - Leave pair as pending

**Commit:**

```
feat: add translation pair auto-sync on accept
```

---

## Task 17: End-to-End Integration Testing

**Files:**
- Create: `cli/src/__tests__/integration.test.ts`

Test the full pipeline with fixture data (no real DB needed):
1. Parse real-world VC content samples
2. Build AST and fingerprint
3. Convert to Gutenberg
4. Verify output is valid Gutenberg block markup
5. Verify flags are generated correctly

Use the real CompMaster content samples captured during research as test fixtures.

**Commit:**

```
test: add end-to-end integration tests with real-world fixtures
```

---

## Task 18: Polish & Edge Cases

**Files:** Various modifications across cli and ui

Address remaining edge cases from design doc Section 11:
- Nested `vc_row_inner` handling
- Base64/URL-encoded `vc_raw_html` decoding
- External image URLs
- Empty posts after conversion warning
- `vc_gitem` flagging for deletion
- Graceful error handling throughout

**Commit:**

```
fix: handle edge cases - nested rows, raw HTML decoding, empty posts
```

---

## Execution Summary

| Task | Component | Dependencies |
|------|-----------|-------------|
| 1 | Monorepo scaffolding | None |
| 2 | VC parser | Task 1 |
| 3 | Fingerprinter | Task 2 |
| 4 | WP DB connection | Task 1 |
| 5 | SQLite app DB | Task 1 |
| 6 | WP data queries | Task 4 |
| 7 | Gutenberg serializer | Task 1 |
| 8 | VC converter | Tasks 2, 3, 7 |
| 9 | Express API | Tasks 4, 5, 6, 8 |
| 10 | React UI foundation | Task 1 |
| 11 | Review queue | Tasks 9, 10 |
| 12 | Source preview | Tasks 10, 11 |
| 13 | Gutenberg editor | Task 10 |
| 14 | Action bar | Tasks 9, 11, 12, 13 |
| 15 | Settings page | Tasks 9, 10 |
| 16 | Translation sync | Tasks 9, 14 |
| 17 | Integration tests | Tasks 2-8 |
| 18 | Polish & edge cases | All |

**Parallelizable groups:**
- Tasks 2-5 can run in parallel (parser, fingerprint, WP DB, SQLite)
- Tasks 10-13 can partially overlap (UI components)
- Task 17 can start after Task 8

**Critical path:** 1 → 2 → 7 → 8 → 9 → 14 → 16
