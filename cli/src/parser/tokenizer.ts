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

// Only match VC shortcodes (vc_*) to avoid MS Office comments like [if !supportLists] or [endif]
const SHORTCODE_REGEX = /\[(\/?)(vc_[\w-]+)((?:\s+[\w-]+(?:="[^"]*"|=\S+)?)*)\s*\]/g;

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
