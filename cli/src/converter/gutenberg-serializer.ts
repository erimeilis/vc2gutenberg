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

export function serializeParagraph(content: string, attrs: BlockAttrs = {}): string {
  const attrStr = serializeAttrs(attrs);
  const classAttr = attrs.className ? ` class="${attrs.className}"` : '';
  return `<!-- wp:paragraph${attrStr} -->\n<p${classAttr}>${content}</p>\n<!-- /wp:paragraph -->`;
}

export function serializeHeading(content: string, level: number = 2, attrs: BlockAttrs = {}): string {
  const fullAttrs = { level, ...attrs };
  const attrStr = serializeAttrs(fullAttrs);
  return `<!-- wp:heading${attrStr} -->\n<h${level} class="wp-block-heading">${content}</h${level}>\n<!-- /wp:heading -->`;
}

export function serializeColumn(innerBlocks: string, width?: string): string {
  const attrs: BlockAttrs = {};
  if (width) attrs.width = width;
  const attrStr = serializeAttrs(attrs);
  return `<!-- wp:column${attrStr} -->\n<div class="wp-block-column">\n${innerBlocks}\n</div>\n<!-- /wp:column -->`;
}

export function serializeColumns(columns: string[]): string {
  const inner = columns.join('\n\n');
  return `<!-- wp:columns -->\n<div class="wp-block-columns">\n${inner}\n</div>\n<!-- /wp:columns -->`;
}

export function serializeImage(opts: { id?: number; url?: string; alt?: string; className?: string }): string {
  const attrs: BlockAttrs = {};
  if (opts.id) attrs.id = opts.id;
  if (opts.className) attrs.className = opts.className;
  const attrStr = serializeAttrs(attrs);
  const url = opts.url || '';
  const alt = opts.alt || '';
  return `<!-- wp:image${attrStr} -->\n<figure class="wp-block-image"><img src="${url}" alt="${alt}"/></figure>\n<!-- /wp:image -->`;
}

export function serializeSeparator(attrs: BlockAttrs = {}): string {
  const attrStr = serializeAttrs(attrs);
  return `<!-- wp:separator${attrStr} -->\n<hr class="wp-block-separator has-alpha-channel-opacity"/>\n<!-- /wp:separator -->`;
}

export function serializeList(items: string[], attrs: BlockAttrs & { ordered?: boolean } = {}): string {
  const { ordered, ...rest } = attrs;
  const blockAttrs: BlockAttrs = { ...rest };
  if (ordered) blockAttrs.ordered = true;
  const attrStr = serializeAttrs(blockAttrs);
  const tag = ordered ? 'ol' : 'ul';
  const classAttr = rest.className ? ` class="${rest.className}"` : '';
  const listItems = items.map((item) => `<li>${item}</li>`).join('');
  return `<!-- wp:list${attrStr} -->\n<${tag}${classAttr}>${listItems}</${tag}>\n<!-- /wp:list -->`;
}

export function serializeButton(text: string, url: string, attrs: BlockAttrs = {}): string {
  const attrStr = serializeAttrs(attrs);
  return `<!-- wp:button${attrStr} -->\n<div class="wp-block-button"><a class="wp-block-button__link" href="${url}">${text}</a></div>\n<!-- /wp:button -->`;
}

export function serializeEmbed(url: string, attrs: BlockAttrs = {}): string {
  const attrStr = serializeAttrs({ url, ...attrs });
  return `<!-- wp:embed${attrStr} -->\n<figure class="wp-block-embed"><div class="wp-block-embed__wrapper">${url}</div></figure>\n<!-- /wp:embed -->`;
}
