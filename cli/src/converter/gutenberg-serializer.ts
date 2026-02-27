/**
 * Gutenberg block serializer - generates valid WordPress block markup.
 *
 * Each function produces the HTML-comment-delimited format that WordPress
 * uses internally for Gutenberg blocks.
 */

interface BlockAttrs {
  className?: string;
  [key: string]: unknown;
}

function serializeAttrs(attrs: BlockAttrs): string {
  const filtered = Object.fromEntries(
    Object.entries(attrs).filter(([, v]) => v !== undefined && v !== null),
  );
  if (Object.keys(filtered).length === 0) return '';
  return ' ' + JSON.stringify(filtered);
}

function escapeHtmlAttr(str: string): string {
  return str.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
}

/**
 * Normalize inline HTML for Gutenberg compatibility.
 * Gutenberg's block grammar expects semantic tags (<strong>, <em>)
 * rather than presentational ones (<b>, <i>).
 * Also strips VC legacy wrappers that are invalid inside Gutenberg blocks.
 */
function normalizeInlineHtml(html: string): string {
  return html
    // Presentational → semantic tags (strip attrs from all inline formatting tags)
    .replace(/<b(?:\s[^>]*)?>|<b>/gi, '<strong>')
    .replace(/<\/b>/gi, '</strong>')
    .replace(/<strong\s[^>]*>/gi, '<strong>')
    .replace(/<i(?:\s[^>]*)?>|<i>/gi, '<em>')
    .replace(/<\/i>/gi, '</em>')
    .replace(/<em\s[^>]*>/gi, '<em>')
    .replace(/<u(?:\s[^>]*)?>|<u>/gi, '<u>')
    .replace(/<\/u>/gi, '</u>')
    // Strip all span wrappers (VC legacy, Google Translate, etc.)
    .replace(/<span\s[^>]*>/gi, '')
    .replace(/<span>/gi, '')
    .replace(/<\/span>/gi, '')
    .replace(/<font[^>]*>/gi, '')
    .replace(/<\/font>/gi, '')
    // Strip <center> tags (invalid in Gutenberg blocks)
    .replace(/<\/?center>/gi, '')
    // Strip style/class attrs from <a> tags (keep only href)
    .replace(/<a\s+(?:[^>]*?\s)?(href="[^"]*")[^>]*>/gi, '<a $1>')
    // Decode &nbsp; to regular space (Gutenberg doesn't expect entities in content)
    .replace(/&nbsp;/g, ' ')
    // Collapse newlines to spaces (Gutenberg expects single-line <p> content)
    .replace(/\n/g, ' ')
    // Collapse multiple consecutive spaces
    .replace(/ {2,}/g, ' ');
}

export function serializeParagraph(content: string, attrs: BlockAttrs = {}): string {
  const normalized = normalizeInlineHtml(content);
  // Skip paragraphs that are empty after normalization (e.g. &nbsp;-only)
  const textOnly = normalized.replace(/<[^>]+>/g, '').trim();
  if (!textOnly) return '';
  const attrStr = serializeAttrs(attrs);
  const classAttr = attrs.className ? ` class="${attrs.className}"` : '';
  return `<!-- wp:paragraph${attrStr} -->\n<p${classAttr}>${normalized}</p>\n<!-- /wp:paragraph -->`;
}

export function serializeHeading(content: string, level: number = 2, attrs: BlockAttrs = {}): string {
  const fullAttrs = { level, ...attrs };
  const attrStr = serializeAttrs(fullAttrs);
  return `<!-- wp:heading${attrStr} -->\n<h${level} class="wp-block-heading">${content}</h${level}>\n<!-- /wp:heading -->`;
}

export function serializeColumn(innerBlocks: string, width?: string): string {
  const attrs: BlockAttrs = {};
  if (width) attrs.width = `${width}%`;
  const attrStr = serializeAttrs(attrs);
  const styleAttr = width ? ` style="flex-basis:${width}%"` : '';
  return `<!-- wp:column${attrStr} -->\n<div class="wp-block-column"${styleAttr}>\n${innerBlocks}\n</div>\n<!-- /wp:column -->`;
}

export function serializeColumns(columns: string[]): string {
  const inner = columns.join('\n\n');
  return `<!-- wp:columns -->\n<div class="wp-block-columns">\n${inner}\n</div>\n<!-- /wp:columns -->`;
}

export function serializeImage(opts: { id?: number; url?: string; alt?: string; sizeSlug?: string; className?: string }): string {
  // Skip image blocks with no valid URL — produces invalid block markup
  if (!opts.url) {
    return `<!-- wp:paragraph {"className":"vc-legacy-missing-image"} -->\n<p class="vc-legacy-missing-image">[Image ID ${opts.id || '?'} — URL not resolved]</p>\n<!-- /wp:paragraph -->`;
  }
  const attrs: BlockAttrs = {};
  if (opts.id && opts.id > 0) attrs.id = opts.id;
  attrs.url = opts.url;
  if (opts.alt) attrs.alt = opts.alt;
  attrs.sizeSlug = opts.sizeSlug || 'full';
  attrs.linkDestination = 'none';
  if (opts.className) attrs.className = opts.className;
  const attrStr = serializeAttrs(attrs);
  const alt = escapeHtmlAttr(opts.alt || '');
  const imgClass = opts.id && opts.id > 0 ? ` class="wp-image-${opts.id}"` : '';
  return `<!-- wp:image${attrStr} -->\n<figure class="wp-block-image size-full"><img src="${opts.url}" alt="${alt}"${imgClass}/></figure>\n<!-- /wp:image -->`;
}

export function serializeSeparator(attrs: BlockAttrs = {}): string {
  const attrStr = serializeAttrs(attrs);
  return `<!-- wp:separator${attrStr} -->\n<hr class="wp-block-separator has-alpha-channel-opacity"/>\n<!-- /wp:separator -->`;
}

/**
 * Structured list item with optional nested list (for depth-aware parsing).
 */
export interface ListItemData {
  content: string;
  nested?: { items: ListItemData[]; ordered: boolean };
}

/**
 * Serialize a list block with wp:list-item inner blocks (WP 6.1+ format).
 * Accepts either plain string items or structured ListItemData with nesting.
 */
export function serializeList(
  items: (string | ListItemData)[],
  attrs: BlockAttrs & { ordered?: boolean } = {},
): string {
  const { ordered, ...rest } = attrs;
  const blockAttrs: BlockAttrs = { ...rest };
  if (ordered) blockAttrs.ordered = true;
  const attrStr = serializeAttrs(blockAttrs);
  const tag = ordered ? 'ol' : 'ul';
  const classAttr = rest.className ? ` class="${rest.className}"` : '';
  // WP 6.1+ uses wp:list-item inner blocks
  const listItems = items.map((item) => {
    if (typeof item === 'string') {
      return `<!-- wp:list-item -->\n<li>${normalizeInlineHtml(item)}</li>\n<!-- /wp:list-item -->`;
    }
    // Structured item with optional nested list
    const content = normalizeInlineHtml(item.content);
    if (item.nested && item.nested.items.length > 0) {
      const nestedBlock = serializeList(item.nested.items, { ordered: item.nested.ordered });
      return `<!-- wp:list-item -->\n<li>${content}\n${nestedBlock}</li>\n<!-- /wp:list-item -->`;
    }
    return `<!-- wp:list-item -->\n<li>${content}</li>\n<!-- /wp:list-item -->`;
  }).join('\n');
  return `<!-- wp:list${attrStr} -->\n<${tag}${classAttr}>\n${listItems}\n</${tag}>\n<!-- /wp:list -->`;
}

export function serializeButton(text: string, url: string, attrs: BlockAttrs = {}): string {
  const attrStr = serializeAttrs(attrs);
  const safeUrl = escapeHtmlAttr(url);
  return `<!-- wp:button${attrStr} -->\n<div class="wp-block-button"><a class="wp-block-button__link" href="${safeUrl}">${text}</a></div>\n<!-- /wp:button -->`;
}

export function serializeEmbed(url: string, attrs: BlockAttrs = {}): string {
  const attrStr = serializeAttrs({ url, ...attrs });
  return `<!-- wp:embed${attrStr} -->\n<figure class="wp-block-embed"><div class="wp-block-embed__wrapper">${url}</div></figure>\n<!-- /wp:embed -->`;
}
