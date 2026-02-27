# VC2Gut — Visual Composer to Gutenberg Migration Tool

Universal migration tool that converts Visual Composer (WPBakery) shortcodes to native Gutenberg blocks. Designed for bulk migration with pattern-based review workflow.

## Requirements

- **Node.js 22 or 24+** (check with `node -v`)
- MySQL/MariaDB (your WordPress database)

## Quick Start

```bash
cd vc2gut

# Install dependencies
npm install

# Create .env with your WordPress DB credentials
cp .env.example .env
# Edit .env with your database details (or let it auto-discover from wp-config.php)

# Run in dev mode (starts API server + React UI)
npm run dev
```

Open http://localhost:5173 in your browser.

## Configuration

The tool discovers your WordPress database in this order:

1. **`.env` file** in the vc2gut directory (recommended)
2. **`wp-config.php`** auto-discovery (walks up parent directories)

### .env variables

```env
# Option A: Individual variables
WP_DB_HOST=localhost
WP_DB_PORT=3306
WP_DB_USER=root
WP_DB_PASSWORD=
WP_DB_NAME=compmaster
WP_TABLE_PREFIX=wp_

# Option B: Connection URL
WP_DATABASE_URL=mysql://root:password@localhost:3306/compmaster

# Server
PORT=3001
```

### Auto-discovery (Valet/MAMP/etc.)

If vc2gut is inside your WordPress project (e.g. `compmaster/vc2gut/`), it will find `wp-config.php` automatically — no `.env` needed.

## How It Works

1. **Scan** — reads all posts containing `[vc_` shortcodes from WordPress DB
2. **Parse** — tokenizes shortcodes into AST (Abstract Syntax Tree)
3. **Fingerprint** — generates structural hash to group identical page layouts
4. **Convert** — maps VC elements to Gutenberg blocks
5. **Review** — side-by-side UI: original VC source (left) vs converted Gutenberg (right)
6. **Accept** — saves converted content back to WordPress, updates `post_content`

### Pattern-Based Review

Posts with identical VC structure share the same fingerprint. Accept one, and you can batch-accept the entire pattern — saving time on sites with hundreds of templated pages.

### Translation Pair Sync

If using Polylang, accepting a post will auto-accept its translation pair when they share the same structure (same fingerprint).

## Architecture

```
vc2gut/
├── cli/                  # Backend (Express API + conversion engine)
│   └── src/
│       ├── parser/       # VC shortcode tokenizer + AST builder
│       ├── fingerprint/  # Structural fingerprinting (xxhash)
│       ├── converter/    # VC → Gutenberg block serializer
│       ├── db/           # MySQL (WordPress) + SQLite (app state)
│       └── server/       # Express API routes
├── ui/                   # Frontend (React + Vite)
│   └── src/
│       ├── components/   # ReviewQueue, SourcePreview, GutenbergEditor, ActionBar, Settings
│       ├── hooks/        # useApi
│       └── i18n/         # English translations
└── data/                 # SQLite database (auto-created)
```

## Supported VC Elements

| VC Shortcode | Gutenberg Block | Notes |
|---|---|---|
| `vc_row` (1 col) | Unwrapped | Content promoted to top level |
| `vc_row` (N cols) | `core/columns` | Width preserved |
| `vc_row_inner` | `core/columns` | Same as vc_row |
| `vc_column_text` | Split into blocks | Headings, paragraphs, lists, tables |
| `vc_single_image` | `core/image` | Flagged if matches featured image |
| `vc_separator` | `core/separator` | |
| `vc_btn` | `core/button` | |
| `vc_video` | `core/embed` | |
| `vc_message` | `core/paragraph` | With legacy CSS class |
| `vc_empty_space` | Removed | |
| `vc_tta_accordion` | Flagged | Needs manual review |
| `vc_raw_html` | Decoded + split | Base64/URL-encoded content handled |
| `vc_basic_grid` | Flagged | Archive template, flag for removal |

## npm Scripts

```bash
npm run dev        # Start both API (port 3001) and UI (port 5173)
npm run dev:cli    # Start API server only (with hot reload)
npm run dev:ui     # Start React UI only
npm run build      # Build both for production
npm run test       # Run all tests (74 tests)
npm run lint       # TypeScript type checking
```

## API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/health` | Connection status |
| GET | `/api/stats` | Migration progress counts |
| GET | `/api/patterns` | All structural patterns |
| GET | `/api/posts` | Posts with optional filters |
| GET | `/api/posts/:id` | Single post with translation pair info |
| POST | `/api/posts/:id/accept` | Save to WordPress + auto-sync pair |
| POST | `/api/posts/:id/reject` | Mark as rejected with optional note |
| POST | `/api/posts/:id/skip` | Mark as skipped |
| PATCH | `/api/posts/:id/content` | Save user edits |
| POST | `/api/patterns/:id/accept` | Batch accept all posts in pattern |
| POST | `/api/scan` | Re-scan WordPress database |
| GET | `/api/settings` | App settings |
| PATCH | `/api/settings` | Update a setting |

## Troubleshooting

### `ERR_DLOPEN_FAILED` / `NODE_MODULE_VERSION` mismatch

If you switched Node versions after installing, the native `better-sqlite3` module needs rebuilding:

```bash
npm rebuild better-sqlite3
```

Or do a clean install:

```bash
rm -rf node_modules && npm install
```

### Cannot find WordPress database config

The tool looks for credentials in this order:
1. `.env` file in the `vc2gut/` directory
2. `wp-config.php` in parent directories (`../`, `../../`)

If neither exists, create a `.env` from the example: `cp .env.example .env`

## Tech Stack

- **Backend**: Express 5, TypeScript 5.9, mysql2, better-sqlite3
- **Frontend**: React 19, Vite 7.3, i18next
- **Testing**: Vitest 4.0
- **Runtime**: Node.js 22 or 24+
