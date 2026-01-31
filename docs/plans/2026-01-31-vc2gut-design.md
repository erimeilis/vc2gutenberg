# VC2Gut - Visual Composer to Gutenberg Migration Tool

**Date**: 2026-01-31
**Status**: Draft
**Repository**: https://github.com/erimeilis/vc2gutenberg

---

## 1. Problem Statement

Thousands of WordPress sites still contain raw Visual Composer (WPBakery) shortcodes in classic editor blocks. When the VC plugin is deactivated or removed, this content becomes unreadable shortcode markup. Converting it manually is impractical for sites with hundreds or thousands of posts.

VC2Gut is a **universal, interactive migration tool** that parses VC shortcodes, converts them to native Gutenberg blocks, and provides an A/B review interface with a real Gutenberg editor for manual adjustments before committing changes.

**Key features**:
- Auto-discovers WordPress DB credentials from `wp-config.php`
- Pattern-based grouping: review one page, batch-accept all pages with identical structure
- Real Gutenberg editor (via Isolated Block Editor) for manual fixes before accepting
- Polylang-aware: auto-syncs translation pairs with matching structure
- Local SQLite for app state - zero pollution of WordPress database
- Dark/light theme, i18n-ready

**Supports 30+ VC shortcodes** including:
- Layout: `vc_row`, `vc_column`, `vc_row_inner`, `vc_column_inner`, `vc_section`
- Content: `vc_column_text`, `vc_single_image`, `vc_custom_heading`, `vc_raw_html`, `vc_video`
- Interactive: `vc_tta_accordion`, `vc_tta_tabs`, `vc_toggle`, `vc_btn`, `vc_message`
- Utility: `vc_empty_space`, `vc_separator`, `vc_text_separator`
- Ultimate Addons: `ultimate_icon_list`, `ultimate_carousel`

---

## 2. Architecture Overview

```
vc2gut/
├── cli/                     # Node.js CLI (TypeScript)
│   ├── src/
│   │   ├── parser/          # VC shortcode parser → AST
│   │   ├── converter/       # AST → Gutenberg block markup
│   │   ├── fingerprint/     # Structural pattern fingerprinting
│   │   ├── db/              # MySQL connection + WP queries
│   │   └── server/          # Express API for React frontend
│   ├── package.json
│   └── tsconfig.json
│
├── ui/                      # React frontend (Vite)
│   ├── src/
│   │   ├── components/
│   │   │   ├── SourcePreview/     # Left panel: rendered VC HTML
│   │   │   ├── GutenbergEditor/   # Right panel: Isolated Block Editor
│   │   │   ├── PatternManager/    # Pattern grouping UI
│   │   │   ├── ReviewQueue/       # Post list with filters/status
│   │   │   ├── ImageReview/       # Image keep/remove toggles
│   │   │   └── AccordionReview/   # Keep/remove accordion decision
│   │   ├── App.tsx
│   │   └── main.tsx
│   ├── package.json
│   └── vite.config.ts
│
├── docs/plans/              # Design documents
└── README.md
```

**Stack**:
- **CLI/Backend**: Node.js + TypeScript + Express + mysql2 + better-sqlite3
- **Frontend**: React + Vite + @automattic/isolated-block-editor + i18next
- **WordPress DB**: Direct MySQL (auto-discovered or .env override)
- **App DB**: Local SQLite for app state (patterns, review status, settings)

---

## 3. VC Shortcode Parser

### 3.1 Parsing Pipeline

```
Raw post_content (string with [vc_*] shortcodes)
  → Tokenizer (regex-based shortcode extraction)
  → AST Builder (nested tree of VC nodes)
  → Structural Fingerprinter (hash of tree shape)
  → Converter (AST → Gutenberg block markup)
```

### 3.2 AST Node Structure

```typescript
interface VCNode {
  tag: string;              // "vc_row", "vc_column", etc.
  attrs: Record<string, string>;  // width="1/2", image="39700", etc.
  children: VCNode[];       // nested shortcodes
  content: string;          // inner HTML content (for vc_column_text, etc.)
}
```

### 3.3 Structural Fingerprint

The fingerprint captures the tree shape, ignoring content:

```typescript
// Example: vc_row[vc_column(1/2)[vc_column_text] + vc_column(1/2)[vc_single_image]]
// Fingerprint: "row>col:1/2>text|col:1/2>img"

function fingerprint(node: VCNode): string {
  const tag = shortTag(node.tag);           // "vc_row" → "row"
  const width = node.attrs.width || "full"; // column width
  const childPrints = node.children.map(fingerprint).join("|");
  return childPrints ? `${tag}:${width}>${childPrints}` : `${tag}:${width}`;
}
```

Posts with identical fingerprints form a **pattern group**. The UI shows group count and lets user name them.

---

## 4. Conversion Rules

### 4.1 Shortcode → Gutenberg Mapping

| VC Shortcode | Gutenberg Output | Notes |
|---|---|---|
| `vc_row` + multiple `vc_column` | `core/columns` + `core/column` | Preserve width ratios |
| `vc_row` + single `vc_column` | Unwrap (no columns needed) | Just output inner content |
| `vc_row_inner` + `vc_column_inner` | `core/columns` + `core/column` (nested) | Same as outer |
| `vc_column_text` containing `<h2>` etc. | `core/heading` + `core/paragraph` | Split by HTML structure |
| `vc_column_text` plain text | `core/paragraph` | Direct conversion |
| `vc_column_text` with `<ul>/<ol>` | `core/list` | Preserve list items |
| `vc_column_text` with `<table class="table_offer">` | `core/list` with class `vc-legacy-nav-table` | Marker class for future widget extraction |
| `vc_column_text` with other `<table>` | `core/table` | Standard table conversion |
| `vc_single_image` matching `_thumbnail_id` | **Remove** | Already shown by theme widget |
| `vc_single_image` (other) | `core/image` | Flag for review in UI |
| `vc_message` | `core/paragraph` with class `vc-legacy-message vc-legacy-message--{color}` | Preserve color variant |
| `vc_empty_space` | **Remove** | No equivalent needed |
| `vc_tta_accordion` + `vc_tta_section` | **Flag for review** | User decides: remove (FAQ CPT) or keep as details block |
| `vc_accordion` + `vc_accordion_tab` | **Flag for review** | Same as above |
| `ultimate_icon_list` + items | `core/list` with class `vc-legacy-icon-list` | Icon mapping is separate task |
| `vc_text_separator` | `core/separator` | |
| `vc_raw_html` | Parse decoded HTML → appropriate blocks | Base64 + URL decode first |
| `vc_btn` | `core/button` | Map color/size attrs |
| `vc_video` | `core/embed` | YouTube/Vimeo URLs |
| `vc_icon` | `core/paragraph` with icon class | Marker for future icon block |
| `vc_basic_grid` / `vc_masonry_grid` | **Remove** | Dynamic queries, not static content |
| `dt_portfolio` / `dt_testimonials` / `dt_list` | **Remove** | Theme-specific, already migrated to CPTs |

### 4.2 HTML Content Parsing (inside vc_column_text)

`vc_column_text` contains arbitrary HTML. The converter must split it into proper Gutenberg blocks:

```
<h2>Title</h2>                    → core/heading (level 2)
<p>Some text...</p>               → core/paragraph
<ul><li>Item</li></ul>            → core/list
<table class="table_offer">...</table>  → core/list.vc-legacy-nav-table
<table>...</table>                → core/table
<img src="...">                   → core/image
```

### 4.3 Image Handling

```typescript
async function shouldRemoveImage(postId: number, imageId: number): Promise<boolean> {
  const thumbnailId = await getPostMeta(postId, '_thumbnail_id');
  return thumbnailId && parseInt(thumbnailId) === imageId;
}
```

- **Match with `_thumbnail_id`** → auto-remove
- **No match** → keep as `core/image`, flag for manual review in UI
- **External URL images** (`custom_src` attr) → keep, flag for review

---

## 5. Translation Pair Handling

### 5.1 Polylang Integration

```typescript
async function getTranslationPair(postId: number): Promise<number | null> {
  // Query Polylang's term relationships to find linked translation
  const query = `
    SELECT t2.object_id
    FROM wp_term_relationships t1
    JOIN wp_term_taxonomy tt1 ON t1.term_taxonomy_id = tt1.term_taxonomy_id
    JOIN wp_termmeta tm ON tt1.term_id = tm.term_id
    -- ... Polylang translation group lookup
  `;
}
```

### 5.2 Auto-Sync Logic

```
1. Convert primary page (uk or ru, whichever is reviewed first)
2. Find translation pair via Polylang
3. Compute structural fingerprint of the pair
4. If fingerprints match:
   → Auto-apply same block structure (columns, layout)
   → Keep the pair's own text content
   → Mark as "auto-synced" in review queue
   → Batch-accept with the primary
5. If fingerprints differ:
   → Flag pair for separate review
   → Show "structure differs" warning in UI
```

---

## 6. User Interface

### 6.1 Main Layout

```
┌─────────────────────────────────────────────────────────┐
│  VC2Gut Migration Tool                    [Progress Bar] │
│  Pattern: "service-text-image" (34 pages)  [3/34 done]  │
├──────────────────────┬──────────────────────────────────┤
│                      │                                  │
│   SOURCE (VC)        │   CONVERTED (Gutenberg)          │
│   Rendered HTML      │   Isolated Block Editor          │
│                      │   (drag, edit, rearrange)        │
│                      │                                  │
│  ┌─ Image ──────┐   │   ┌─ Columns Block ──────────┐  │
│  │ [REMOVE:      │   │   │ Col 1: Heading           │  │
│  │  matches      │   │   │        Paragraph          │  │
│  │  featured]    │   │   │ Col 2: [Image flagged]    │  │
│  └──────────────┘   │   └──────────────────────────┘  │
│                      │                                  │
│  ┌─ Accordion ──┐   │   ┌─ [FLAGGED] ──────────────┐  │
│  │ [REVIEW:      │   │   │ Accordion: Keep / Remove  │  │
│  │  FAQ or keep?]│   │   │ ○ Remove (FAQ CPT exists) │  │
│  └──────────────┘   │   │ ○ Keep as details block    │  │
│                      │   └──────────────────────────┘  │
├──────────────────────┴──────────────────────────────────┤
│  [← Prev]  [Reject → Later]  [Accept]  [Accept Pattern]│
│                                                         │
│  Translation pair: uk #12345 — ✅ Same structure (auto) │
└─────────────────────────────────────────────────────────┘
```

### 6.2 Review Queue Sidebar

```
┌─ Review Queue ─────────────────────┐
│ Filter: [All ▾] [Pages ▾] [uk ▾]  │
│                                    │
│ ── Pattern Groups ──               │
│ ▶ service-text-image (34) [✓ 12]  │
│ ▶ pricing-tables (8)      [✓ 0]  │
│ ▶ simple-text (89)        [✓ 45] │
│ ▶ unnamed-A7f3 (15)       [✓ 0]  │
│ ▶ unique (23 ungrouped)           │
│                                    │
│ ── Status ──                       │
│ Pending:   412                     │
│ Accepted:  267                     │
│ Rejected:  40  (review later)      │
│ Total:     719                     │
└────────────────────────────────────┘
```

### 6.3 Action Buttons

| Button | Behavior |
|---|---|
| **Accept** | Save converted Gutenberg to `post_content`, backup to `_vc_original_content` meta. Process translation pair if structure matches. |
| **Accept Pattern** | Accept all remaining pages in the same pattern group. Shows confirmation: "Apply to 22 remaining pages?" |
| **Reject → Later** | Push to "rejected" list for later review. Add optional note. |
| **← Prev / Next →** | Navigate within current pattern group or full queue. |

### 6.4 Flagged Elements

Elements that need user decision appear as highlighted overlays in both panels:

- **Images**: Yellow highlight with "Keep / Remove" toggle
- **Accordions**: Orange highlight with "Remove (FAQ) / Keep (details block)" choice
- **Nav tables**: Blue highlight with "Converted to list with marker class" info badge
- **vc_message**: Green highlight showing the CSS class that will be applied

---

## 7. WordPress DB Connection

### 7.1 Auto-Discovery

The tool auto-discovers MySQL credentials from a standard WordPress installation by parsing `wp-config.php`:

```typescript
interface WPConfig {
  DB_NAME: string;
  DB_USER: string;
  DB_PASSWORD: string;
  DB_HOST: string;
  DB_CHARSET: string;
  table_prefix: string;
}

function discoverWPConfig(projectRoot: string): WPConfig {
  // Search order:
  // 1. wp-config.php in project root
  // 2. wp-config.php one level up (standard WP pattern)
  // 3. .env file in vc2gut root (manual override)

  const candidates = [
    resolve(projectRoot, 'wp-config.php'),
    resolve(projectRoot, '..', 'wp-config.php'),
  ];

  for (const path of candidates) {
    if (existsSync(path)) {
      return parseWPConfig(readFileSync(path, 'utf-8'));
    }
  }

  throw new Error('wp-config.php not found. Use .env for manual config.');
}

function parseWPConfig(content: string): WPConfig {
  // Extract define('DB_NAME', 'value') patterns
  // Extract $table_prefix = 'wp_' pattern
}
```

### 7.2 .env Override

For non-standard setups, custom Docker containers, or remote databases:

```env
# vc2gut/.env
WP_DB_HOST=127.0.0.1
WP_DB_PORT=3306
WP_DB_NAME=compmaster
WP_DB_USER=root
WP_DB_PASSWORD=secret
WP_TABLE_PREFIX=wp_

# Or a single connection string:
WP_DATABASE_URL=mysql://root:secret@127.0.0.1:3306/compmaster
```

Priority: `.env` values override auto-discovered `wp-config.php` values.

---

## 8. App State (SQLite)

The tool stores its own state in a local SQLite database (`vc2gut/data/vc2gut.db`). This keeps all migration metadata separate from WordPress.

### 8.1 Schema

```sql
-- Pattern groups
CREATE TABLE patterns (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  fingerprint TEXT UNIQUE NOT NULL,
  name TEXT,                          -- user-assigned name, nullable
  post_count INTEGER DEFAULT 0,
  accepted_count INTEGER DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Per-post migration state
CREATE TABLE posts (
  post_id INTEGER PRIMARY KEY,        -- WordPress post ID
  post_type TEXT NOT NULL,
  lang TEXT,                           -- 'uk' | 'ru'
  translation_pair_id INTEGER,         -- linked WP post ID
  pattern_id INTEGER REFERENCES patterns(id),
  fingerprint TEXT NOT NULL,
  status TEXT DEFAULT 'pending',       -- pending | accepted | rejected | skipped
  original_content TEXT,               -- raw VC content backup
  converted_content TEXT,              -- generated Gutenberg markup
  user_edited_content TEXT,            -- if user modified in editor
  flagged_elements TEXT,               -- JSON: images, accordions, etc.
  reject_note TEXT,                    -- user note on rejection
  converted_at DATETIME,
  accepted_at DATETIME
);

-- Review session history
CREATE TABLE sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  started_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  ended_at DATETIME,
  posts_reviewed INTEGER DEFAULT 0,
  posts_accepted INTEGER DEFAULT 0,
  posts_rejected INTEGER DEFAULT 0
);

-- App settings
CREATE TABLE settings (
  key TEXT PRIMARY KEY,
  value TEXT
);

-- Default settings
INSERT INTO settings (key, value) VALUES
  ('theme', 'dark'),
  ('locale', 'en'),
  ('wp_config_path', NULL),
  ('auto_sync_translations', 'true');
```

### 8.2 Why SQLite

- **Zero setup** - no extra services, single file
- **Portable** - the entire migration state is one file, easy to backup
- **Fast** - 719 posts is trivial for SQLite
- **Survives restarts** - resume exactly where you left off
- **Separate from WP** - no pollution of WordPress tables with migration tooling

---

## 9. UI: Theme & Internationalization

### 9.1 Dark/Light Theme

Dark theme by default. Toggle in app header.

```typescript
// Theme context
type Theme = 'dark' | 'light';

// CSS strategy: CSS custom properties on :root
// Dark theme loads by default, light theme overrides via [data-theme="light"]
```

```css
:root {
  --bg-primary: #1a1a2e;
  --bg-secondary: #16213e;
  --bg-panel: #0f3460;
  --text-primary: #e0e0e0;
  --text-secondary: #a0a0a0;
  --accent: #4cc9f0;
  --accent-hover: #7dd3fc;
  --success: #4ade80;
  --warning: #fbbf24;
  --danger: #f87171;
  --border: #2a2a4a;
}

[data-theme="light"] {
  --bg-primary: #ffffff;
  --bg-secondary: #f8fafc;
  --bg-panel: #f1f5f9;
  --text-primary: #1e293b;
  --text-secondary: #64748b;
  --accent: #2563eb;
  --accent-hover: #1d4ed8;
  --success: #16a34a;
  --warning: #d97706;
  --danger: #dc2626;
  --border: #e2e8f0;
}
```

### 9.2 Internationalization (i18next)

The app UI supports translation via `i18next` + `react-i18next`. English default, structure ready for ua/ru.

```
ui/src/
  locales/
    en/
      common.json        # Shared UI strings
      review.json        # Review screen strings
      settings.json      # Settings screen strings
    uk/
      common.json
      review.json
      settings.json
```

```typescript
// Usage in components
import { useTranslation } from 'react-i18next';

function AcceptButton() {
  const { t } = useTranslation('review');
  return <button>{t('actions.accept')}</button>;
}
```

```json
// en/review.json
{
  "actions": {
    "accept": "Accept",
    "acceptPattern": "Accept Pattern ({{count}} pages)",
    "reject": "Reject → Later",
    "prev": "Previous",
    "next": "Next"
  },
  "status": {
    "pending": "Pending",
    "accepted": "Accepted",
    "rejected": "Rejected"
  },
  "flags": {
    "imageMatchesFeatured": "Matches featured image — will be removed",
    "imageReview": "Review: keep or remove?",
    "accordionReview": "Accordion: remove (FAQ) or keep?",
    "emptyAfterConversion": "Warning: post will be empty after conversion"
  }
}
```

### 9.3 Settings Page

Accessible from app header gear icon. Stored in SQLite `settings` table.

```
┌─ Settings ──────────────────────────────────────┐
│                                                  │
│  Appearance                                      │
│  ├─ Theme: [● Dark] [○ Light]                   │
│  └─ Language: [English ▾]                        │
│                                                  │
│  Database Connection                             │
│  ├─ Status: ✅ Connected (compmaster @ 127.0.0.1)│
│  ├─ Source: Auto-discovered from wp-config.php   │
│  ├─ Posts with VC: 719                           │
│  └─ [Test Connection]                            │
│                                                  │
│  Conversion                                      │
│  ├─ Auto-sync translations: [✅]                 │
│  ├─ Auto-remove featured images: [✅]            │
│  └─ Backup original content: [✅]                │
│                                                  │
│  Migration Progress                              │
│  ├─ Pending: 412                                 │
│  ├─ Accepted: 267                                │
│  ├─ Rejected: 40                                 │
│  └─ [Export Report] [Reset All]                  │
│                                                  │
└──────────────────────────────────────────────────┘
```

---

## 10. Data Flow

### 10.1 Startup

```
1. CLI reads wp-config.php (or .env) for MySQL credentials
2. Initializes SQLite app database (creates if first run)
3. Connects to WordPress MySQL database
4. Queries all posts with vc_ shortcodes
5. Parses each post → AST → fingerprint
6. Groups posts by fingerprint → stores in SQLite
7. Resolves Polylang translation pairs
8. Starts Express API server
9. Launches Vite dev server for React UI
```

### 10.2 Review Flow

```
1. User opens http://localhost:3000
2. UI loads review queue from API
3. User selects a post or pattern group
4. API returns:
   - Original post_content (raw VC)
   - Rendered HTML (for source preview)
   - Converted Gutenberg markup (for editor)
   - Flagged elements list
   - Translation pair info
5. User reviews, optionally edits in Gutenberg editor
6. User clicks Accept:
   - API saves Gutenberg markup to post_content
   - Backs up original to _vc_original_content meta
   - If translation pair matches: auto-converts pair
   - Updates review status
7. User clicks Accept Pattern:
   - API applies conversion to all posts in pattern group
   - Each gets its own content (not copy-paste - same structure, own text)
   - Translation pairs auto-synced where structure matches
```

### 10.3 Database Operations

```sql
-- Backup original content
INSERT INTO wp_postmeta (post_id, meta_key, meta_value)
VALUES (?, '_vc_original_content', ?);

-- Update with Gutenberg blocks
UPDATE wp_posts SET post_content = ? WHERE ID = ?;

-- Track migration status
INSERT INTO wp_postmeta (post_id, meta_key, meta_value)
VALUES (?, '_vc2gut_status', 'converted');
INSERT INTO wp_postmeta (post_id, meta_key, meta_value)
VALUES (?, '_vc2gut_converted_at', NOW());
INSERT INTO wp_postmeta (post_id, meta_key, meta_value)
VALUES (?, '_vc2gut_pattern', ?);
```

---

## 11. Edge Cases

### 11.1 Nested Rows
`vc_row > vc_column > vc_row_inner > vc_column_inner` → Nested `core/columns`. Parser handles arbitrary depth.

### 11.2 Mixed Content in vc_column_text
HTML content may mix headings, paragraphs, lists, tables in a single `vc_column_text`. The HTML splitter must produce multiple Gutenberg blocks from one shortcode.

### 11.3 Base64/URL-Encoded Content
`vc_raw_html` often contains Base64-encoded then URL-encoded HTML. Decode chain: Base64 → URL decode → parse HTML.

### 11.4 External Images
`vc_single_image` with `source="external_link"` and `custom_src` attribute instead of WP attachment ID. Keep as `core/image` with external URL.

### 11.5 Empty Posts After Conversion
If all content was VC artifacts that get removed (FAQ, nav tables, grid items), the post may end up empty. Flag these for review with "Post will be empty after conversion" warning.

### 11.6 `vc_gitem` / Grid Items
These are template definitions for VC grids, not actual content. The 5 `vc_grid_item` posts can likely be deleted entirely. Flag for confirmation.

---

## 12. Separate Tasks (Out of Scope for v1)

1. **Custom Gutenberg blocks in standalone editor** - Register RedTimber's shared blocks (icon lists, callouts, etc.) in the Isolated Block Editor so they can be used during editing
2. **Icon mapping** - Build Tabler icon equivalents for Ultimate Addons icons used in `ultimate_icon_list`
3. **Post-migration cleanup** - Remove the `app/Shortcodes/` compatibility layer after all content is migrated
4. **CSS cleanup** - Remove VC-related CSS from theme after migration
5. **Legacy URL redirects** - Some links in content point to old `.php` URLs that need rewriting

---

## 13. Implementation Phases

### Phase 1: Foundation
- Project setup (monorepo: cli + ui)
- VC shortcode parser + AST builder
- Structural fingerprinter
- MySQL database connector
- Basic Express API

### Phase 2: Converter
- Implement all conversion rules (Section 4)
- HTML content splitter for vc_column_text
- Image comparison logic (thumbnail matching)
- Translation pair detection

### Phase 3: React UI
- Vite + React setup
- Source preview panel (rendered HTML)
- Integrate @automattic/isolated-block-editor
- Review queue with pattern groups
- Flagged elements UI (images, accordions)
- Action buttons (accept, reject, accept pattern)

### Phase 4: Integration & Polish
- Accept/reject workflow with DB writes
- Pattern batch accept
- Translation pair auto-sync
- Progress tracking
- Rollback capability (restore from _vc_original_content)
- Edge case handling

### Phase 5: Migration Execution
- Run through all 719 posts
- Review unique/complex patterns manually
- Handle rejected items
- Verify site renders correctly
- Remove VC compatibility layer
