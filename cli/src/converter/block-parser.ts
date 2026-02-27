/**
 * Lightweight regex parser for Gutenberg block markup.
 *
 * Splits serialized Gutenberg content into top-level blocks
 * without depending on @wordpress/blocks (server-side only).
 */

export interface ParsedBlock {
  type: string;
  index: number;
  content: string;
}

// Match a Gutenberg block comment opener: <!-- wp:name or <!-- wp:name/sub {"attrs"} -->
const BLOCK_OPEN_RE = /<!--\s+wp:([a-z][a-z0-9-]*(?:\/[a-z][a-z0-9-]*)?)\s/;

// Match self-closing block: <!-- wp:name {"attrs"} /-->  or  <!-- wp:name /-->
const SELF_CLOSING_RE = /^<!--\s+wp:([a-z][a-z0-9-]*(?:\/[a-z][a-z0-9-]*)?)\s[^]*?\/-->/;

// Match block closer: <!-- /wp:name -->
const BLOCK_CLOSE_PREFIX = '<!-- /wp:';

/**
 * Parse Gutenberg markup into a flat list of top-level blocks.
 *
 * Handles:
 *  - Regular blocks:     <!-- wp:paragraph --> ... <!-- /wp:paragraph -->
 *  - Self-closing blocks: <!-- wp:separator /-->
 *  - Nested blocks (only extracts outermost level)
 */
export function parseTopLevelBlocks(markup: string): ParsedBlock[] {
  const blocks: ParsedBlock[] = [];
  let pos = 0;
  let blockIndex = 0;

  while (pos < markup.length) {
    // Find next block comment
    const nextOpen = markup.indexOf('<!-- wp:', pos);
    if (nextOpen === -1) break;

    // Try self-closing first
    const remaining = markup.slice(nextOpen);
    const selfMatch = SELF_CLOSING_RE.exec(remaining);
    if (selfMatch && remaining.indexOf('/-->') < remaining.indexOf('-->') + 1) {
      // Check that /-- comes before the first regular --> (self-closing)
      const slashCloseIdx = remaining.indexOf('/-->');
      const regularCloseIdx = remaining.indexOf('-->');
      if (slashCloseIdx === regularCloseIdx - 1 || slashCloseIdx <= regularCloseIdx) {
        const fullSelfClose = remaining.slice(0, slashCloseIdx + 4);
        // Verify it's truly self-closing (no nested opener before the close)
        const innerOpener = fullSelfClose.indexOf('<!-- wp:', 7);
        if (innerOpener === -1) {
          blocks.push({
            type: selfMatch[1],
            index: blockIndex++,
            content: fullSelfClose,
          });
          pos = nextOpen + fullSelfClose.length;
          continue;
        }
      }
    }

    // Regular block — find the block type from the opener
    const openMatch = BLOCK_OPEN_RE.exec(remaining);
    if (!openMatch) {
      pos = nextOpen + 7;
      continue;
    }
    const blockType = openMatch[1];

    // Find matching closer by tracking nesting depth
    const closerTag = `<!-- /wp:${blockType} -->`;
    const openerPrefix = `<!-- wp:${blockType} `;
    const openerPrefixAlt = `<!-- wp:${blockType}/`; // for self-closing of same type

    let depth = 1;
    let searchPos = nextOpen + openMatch[0].length;

    while (depth > 0 && searchPos < markup.length) {
      const nextOpener = markup.indexOf(openerPrefix, searchPos);
      const nextCloser = markup.indexOf(closerTag, searchPos);

      if (nextCloser === -1) {
        // No closer found — malformed, take rest as content
        searchPos = markup.length;
        break;
      }

      if (nextOpener !== -1 && nextOpener < nextCloser) {
        // Check if this opener is actually self-closing
        const openerSlice = markup.slice(nextOpener);
        const selfCloseCheck = openerSlice.indexOf('/-->');
        const regularCloseCheck = openerSlice.indexOf('-->');
        if (selfCloseCheck !== -1 && selfCloseCheck <= regularCloseCheck) {
          // Self-closing nested block — don't increase depth
          searchPos = nextOpener + selfCloseCheck + 4;
        } else {
          depth++;
          searchPos = nextOpener + openerPrefix.length;
        }
      } else {
        depth--;
        if (depth === 0) {
          const blockEnd = nextCloser + closerTag.length;
          blocks.push({
            type: blockType,
            index: blockIndex++,
            content: markup.slice(nextOpen, blockEnd),
          });
          pos = blockEnd;
        } else {
          searchPos = nextCloser + closerTag.length;
        }
      }
    }

    if (depth !== 0) {
      // Couldn't find closer — skip this opener
      pos = nextOpen + 7;
    }
  }

  return blocks;
}

/**
 * Extract the inner content blocks from a columns/group block.
 * Strips the outer wrapper and any wp:column wrappers, returning inner blocks.
 */
export function extractInnerBlocks(block: ParsedBlock): string[] {
  const content = block.content;

  if (block.type === 'columns') {
    // Extract content from each <!-- wp:column --> ... <!-- /wp:column -->
    const innerBlocks: string[] = [];
    const columnRe = /<!--\s+wp:column\s[^]*?-->([\s\S]*?)<!--\s+\/wp:column\s+-->/g;
    let match: RegExpExecArray | null;
    while ((match = columnRe.exec(content)) !== null) {
      const columnInner = match[1].trim();
      if (columnInner) {
        // Parse inner blocks of each column
        const parsed = parseTopLevelBlocks(columnInner);
        for (const b of parsed) {
          innerBlocks.push(b.content);
        }
      }
    }
    return innerBlocks;
  }

  if (block.type === 'group') {
    // Strip outer group wrapper, extract inner blocks
    const openEnd = content.indexOf('-->') + 3;
    const closeStart = content.lastIndexOf('<!-- /wp:group');
    if (openEnd > 3 && closeStart > openEnd) {
      const inner = content.slice(openEnd, closeStart).trim();
      const parsed = parseTopLevelBlocks(inner);
      return parsed.map((b) => b.content);
    }
  }

  // Fallback: return the whole content
  return [content];
}
