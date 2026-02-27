/**
 * HTML content splitter - converts raw HTML into Gutenberg blocks.
 *
 * Splits HTML by block-level elements and maps each to the appropriate
 * Gutenberg serializer function. Handles headings, paragraphs, lists,
 * tables (including VC table_offer pattern), divs, and plain text.
 */

import {
  serializeParagraph,
  serializeHeading,
  serializeList,
  serializeButton,
  type ListItemData,
} from './gutenberg-serializer';

// Regex to split HTML into block-level chunks.
// Uses a greedy match for table/blockquote to capture nested content.
// NOTE: <ul>, <ol>, and <div> are NOT matched here — they support nesting
// and are handled by extractNestedBlock() with depth tracking.
const BLOCK_ELEMENT_RE = /(<table[^>]*>[\s\S]*?<\/table>|<blockquote[^>]*>[\s\S]*?<\/blockquote>|<(?:h[1-6]|p|figure)[^>]*>[\s\S]*?<\/(?:h[1-6]|p|figure)>|<(?:img|hr|br)[^>]*\/?>)/gi;

// Regexes to detect start of nestable block tags
const DIV_OPEN_RE = /<div[^>]*>/gi;
const UL_OPEN_RE = /<ul[^>]*>/gi;
const OL_OPEN_RE = /<ol[^>]*>/gi;

// Match heading tags
const HEADING_RE = /^<h([1-6])[^>]*>([\s\S]*?)<\/h\1>$/i;

// Match paragraph tags
const PARAGRAPH_RE = /^<p[^>]*>([\s\S]*?)<\/p>$/i;

// Match unordered list
const UL_RE = /^<ul[^>]*>([\s\S]*?)<\/ul>$/i;

// Match ordered list
const OL_RE = /^<ol[^>]*>([\s\S]*?)<\/ol>$/i;

// Match table (general)
const TABLE_RE = /^<table[^>]*>([\s\S]*?)<\/table>$/i;

// Match table rows
const TR_RE = /<tr[^>]*>([\s\S]*?)<\/tr>/gi;
// Match table header cells
const TH_RE = /<th[^>]*>([\s\S]*?)<\/th>/gi;
// Match table data cells
const TD_RE = /<td[^>]*>([\s\S]*?)<\/td>/gi;

// Match div tags
const DIV_RE = /^<div[^>]*>([\s\S]*?)<\/div>$/i;

// Match blockquote tags
const BLOCKQUOTE_RE = /^<blockquote[^>]*>([\s\S]*?)<\/blockquote>$/i;


/**
 * Extract top-level <li> items from list HTML, correctly handling nested lists.
 * Uses depth tracking (like extractDivBlock) instead of regex to avoid
 * the lazy-quantifier bug where nested </li> terminates the parent match.
 */
function extractListItems(html: string): ListItemData[] {
  const items: ListItemData[] = [];
  let pos = 0;

  while (pos < html.length) {
    // Find next <li opening
    const liOpen = html.indexOf('<li', pos);
    if (liOpen === -1) break;
    const liOpenEnd = html.indexOf('>', liOpen);
    if (liOpenEnd === -1) break;

    // Find matching </li> respecting nesting depth
    let depth = 1;
    let searchPos = liOpenEnd + 1;
    let liClosePos = -1;

    while (depth > 0 && searchPos < html.length) {
      const nextOpen = html.indexOf('<li', searchPos);
      const nextClose = html.indexOf('</li>', searchPos);

      if (nextClose === -1) break; // malformed, bail

      if (nextOpen !== -1 && nextOpen < nextClose) {
        // Verify it's a real opening tag (has closing >)
        const tagEnd = html.indexOf('>', nextOpen);
        if (tagEnd !== -1 && tagEnd < nextClose) {
          depth++;
          searchPos = tagEnd + 1;
          continue;
        }
      }

      depth--;
      if (depth === 0) {
        liClosePos = nextClose;
      }
      searchPos = nextClose + '</li>'.length;
    }

    if (liClosePos === -1) break; // couldn't find closing tag

    const itemHtml = html.slice(liOpenEnd + 1, liClosePos).trim();

    // Check for nested <ul> or <ol> inside this item
    const nestedUlMatch = itemHtml.match(/<ul[^>]*>[\s\S]*<\/ul>/i);
    const nestedOlMatch = itemHtml.match(/<ol[^>]*>[\s\S]*<\/ol>/i);
    const nestedMatch = nestedUlMatch || nestedOlMatch;

    if (nestedMatch) {
      const textBefore = itemHtml.slice(0, nestedMatch.index!).trim();
      // Extract inner list HTML (between <ul/ol> tags)
      const innerMatch = nestedMatch[0].match(/^<(?:ul|ol)[^>]*>([\s\S]*)<\/(?:ul|ol)>$/i);
      const innerHtml = innerMatch ? innerMatch[1] : '';
      items.push({
        content: textBefore,
        nested: {
          items: extractListItems(innerHtml),
          ordered: !!nestedOlMatch && !nestedUlMatch,
        },
      });
    } else {
      items.push({ content: itemHtml });
    }

    pos = liClosePos + '</li>'.length;
  }

  return items;
}

function stripTags(html: string): string {
  return html.replace(/<[^>]+>/g, '').trim();
}

/**
 * Extract a complete block starting at the given offset for a nestable tag,
 * correctly handling same-tag nesting by counting open/close tags.
 * Works for div, ul, ol, or any tag that can nest inside itself.
 * Returns [fullMatch, endIndex] or null if the tag isn't found at offset.
 */
function extractNestedBlock(html: string, offset: number, tagName: string): [string, number] | null {
  const openTag = new RegExp(`<${tagName}[^>]*>`, 'gi');
  const closeTag = `</${tagName}>`;
  openTag.lastIndex = offset;
  const openMatch = openTag.exec(html);
  if (!openMatch || openMatch.index !== offset) return null;

  let depth = 1;
  let pos = offset + openMatch[0].length;

  while (depth > 0 && pos < html.length) {
    const openIdx = html.indexOf(`<${tagName}`, pos);
    const closeIdx = html.indexOf(closeTag, pos);

    if (closeIdx === -1) break; // malformed HTML, bail

    if (openIdx !== -1 && openIdx < closeIdx) {
      const tagEnd = html.indexOf('>', openIdx);
      if (tagEnd !== -1 && tagEnd < closeIdx) {
        depth++;
        pos = tagEnd + 1;
        continue;
      }
    }

    depth--;
    if (depth === 0) {
      const endPos = closeIdx + closeTag.length;
      return [html.slice(offset, endPos), endPos];
    }
    pos = closeIdx + closeTag.length;
  }

  return null;
}

/**
 * Strip block-level elements from content intended for inline use (e.g. inside <p>).
 * Preserves text and inline elements (a, strong, em, br, span).
 */
function stripBlockElements(html: string): string {
  return html
    .replace(/<\/?(div|section|article|aside|header|footer|nav|main|figure|figcaption|blockquote)[^>]*>/gi, '')
    .replace(/<\/?(h[1-6])[^>]*>/gi, '')
    .trim();
}

/**
 * Clean cell content: strip inline styles/classes but preserve text and links.
 * Gutenberg table cells only support inline content (text, links, strong, em, br).
 */
function cleanCellContent(html: string): string {
  return html
    // Remove <span> wrappers (with any attrs) but keep inner content
    .replace(/<span[^>]*>/gi, '')
    .replace(/<\/span>/gi, '')
    // Remove <font> wrappers
    .replace(/<font[^>]*>/gi, '')
    .replace(/<\/font>/gi, '')
    // Strip block-level elements that are invalid in table cells
    .replace(/<\/?(div|section|article|h[1-6]|blockquote|figure|figcaption)[^>]*>/gi, '')
    // Convert <p> to <br> (paragraph separators inside cells)
    .replace(/<p[^>]*>/gi, '<br>')
    .replace(/<\/p>/gi, '')
    // Normalize <b>/<i> to <strong>/<em>
    .replace(/<b(?:\s[^>]*)?>|<b>/gi, '<strong>')
    .replace(/<\/b>/gi, '</strong>')
    .replace(/<i(?:\s[^>]*)?>|<i>/gi, '<em>')
    .replace(/<\/i>/gi, '</em>')
    // Clean up consecutive <br> tags (collapse to single)
    .replace(/(<br\s*\/?\s*>\s*){2,}/gi, '<br>')
    // Remove leading <br>
    .replace(/^(\s*<br\s*\/?\s*>\s*)+/i, '')
    // Remove trailing <br>
    .replace(/(\s*<br\s*\/?\s*>\s*)+$/i, '')
    .trim();
}

/**
 * Convert HTML table to Gutenberg wp:table block.
 * Restructures into <thead>/<tbody> format that Gutenberg expects.
 */
function convertTable(tableHtml: string): string {
  const headRows: string[] = [];
  const bodyRows: string[] = [];

  TR_RE.lastIndex = 0;
  let trMatch: RegExpExecArray | null;

  while ((trMatch = TR_RE.exec(tableHtml)) !== null) {
    const rowContent = trMatch[1];

    // Check if row contains <th> cells
    TH_RE.lastIndex = 0;
    const hasHeader = TH_RE.test(rowContent);

    if (hasHeader) {
      // Extract <th> cells
      TH_RE.lastIndex = 0;
      const cells: string[] = [];
      let thMatch: RegExpExecArray | null;
      while ((thMatch = TH_RE.exec(rowContent)) !== null) {
        cells.push(`<th>${cleanCellContent(thMatch[1])}</th>`);
      }
      headRows.push(`<tr>${cells.join('')}</tr>`);
    } else {
      // Extract <td> cells
      TD_RE.lastIndex = 0;
      const cells: string[] = [];
      let tdMatch: RegExpExecArray | null;
      while ((tdMatch = TD_RE.exec(rowContent)) !== null) {
        cells.push(`<td>${cleanCellContent(tdMatch[1])}</td>`);
      }
      if (cells.length > 0) {
        bodyRows.push(`<tr>${cells.join('')}</tr>`);
      }
    }
  }

  const thead = headRows.length > 0
    ? `<thead>${headRows.join('')}</thead>`
    : '';
  const tbody = bodyRows.length > 0
    ? `<tbody>${bodyRows.join('')}</tbody>`
    : '';

  const attrs = thead ? ' {"hasFixedLayout":false}' : '';

  return `<!-- wp:table${attrs} -->\n<figure class="wp-block-table"><table>${thead}${tbody}</table></figure>\n<!-- /wp:table -->`;
}

// Match <center><a href="...">text</a></center> pattern (optionally wrapped in <p>)
const CENTER_LINK_RE = /^(?:<p[^>]*>)?\s*<center>\s*<a\s[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>\s*<\/center>\s*(?:<\/p>)?$/i;

function convertElement(html: string): string | null {
  const trimmed = html.trim();
  if (!trimmed) return null;

  // Centered link → Gutenberg button (must check before paragraph)
  let match = CENTER_LINK_RE.exec(trimmed);
  if (match) {
    const url = match[1];
    const text = stripTags(match[2]);
    if (text && url) return serializeButton(text, url);
    if (text) return serializeParagraph(text);
    return null;
  }

  // Heading
  match = HEADING_RE.exec(trimmed);
  if (match) {
    const level = parseInt(match[1]);
    const content = stripTags(match[2]);
    return serializeHeading(content, level);
  }

  // Paragraph
  match = PARAGRAPH_RE.exec(trimmed);
  if (match) {
    const content = match[1].trim();
    if (!content) return null;
    return serializeParagraph(content);
  }

  // Unordered list
  match = UL_RE.exec(trimmed);
  if (match) {
    const items = extractListItems(match[1]);
    return serializeList(items);
  }

  // Ordered list
  match = OL_RE.exec(trimmed);
  if (match) {
    const items = extractListItems(match[1]);
    return serializeList(items, { ordered: true });
  }

  // Any table → Gutenberg table block
  match = TABLE_RE.exec(trimmed);
  if (match) {
    return convertTable(trimmed);
  }

  // Blockquote → Gutenberg quote block
  match = BLOCKQUOTE_RE.exec(trimmed);
  if (match) {
    const inner = match[1].trim();
    const text = stripTags(inner);
    if (!text) return null;
    return `<!-- wp:quote -->\n<blockquote class="wp-block-quote"><p>${text}</p></blockquote>\n<!-- /wp:quote -->`;
  }

  // Div → recurse into inner content
  match = DIV_RE.exec(trimmed);
  if (match) {
    const inner = match[1].trim();
    if (!inner) return null;
    // Recurse: the div's inner HTML may contain block elements
    const innerBlocks = splitHTMLToBlocks(inner);
    return innerBlocks.length > 0 ? innerBlocks.join('\n\n') : null;
  }

  return null;
}

/**
 * Strip MS Office conditional comments that Word/Outlook insert.
 * These appear as: <!-- [if ...]-->content<!--[endif]--> or just the comment markers.
 * Also handles variations without spaces: <!--[if ...]-->
 */
function stripMsOfficeComments(html: string): string {
  return html
    // Remove conditional comment blocks entirely: <!-- [if ...]-->...<!--[endif]-->
    // These wrap content that should be shown/hidden based on MS Office version
    .replace(/<!--\s*\[if[^\]]*\]>[\s\S]*?<!\[endif\]-->/gi, '')
    // Remove standalone opening comments: <!-- [if !supportLists]-->
    .replace(/<!--\s*\[if[^\]]*\]-->/gi, '')
    // Remove standalone closing comments: <!--[endif]-->
    .replace(/<!--\s*\[endif\]\s*-->/gi, '')
    // Remove any remaining [if ...] or [endif] text that might be orphaned
    .replace(/\[if\s+[^\]]*\]/gi, '')
    .replace(/\[endif\]/gi, '');
}

export function splitHTMLToBlocks(html: string): string[] {
  if (!html || !html.trim()) return [];

  // Clean MS Office conditional comments before processing
  html = stripMsOfficeComments(html);

  const blocks: string[] = [];
  const elements: string[] = [];

  // Two-pass extraction:
  // Pass 1: Use regex for non-div block elements
  // Pass 2: Use nesting-aware extractor for <div> elements
  // Merge both into a sorted list of [startIndex, endIndex, content] ranges

  const ranges: Array<[number, number, string]> = [];

  // Pass 1: Non-div block elements
  let match: RegExpExecArray | null;
  BLOCK_ELEMENT_RE.lastIndex = 0;
  while ((match = BLOCK_ELEMENT_RE.exec(html)) !== null) {
    ranges.push([match.index, match.index + match[0].length, match[0]]);
  }

  // Pass 2: Nesting-aware extraction for ul, ol, and div
  const nestablePatterns: Array<[RegExp, string]> = [
    [UL_OPEN_RE, 'ul'],
    [OL_OPEN_RE, 'ol'],
    [DIV_OPEN_RE, 'div'],
  ];
  for (const [openRe, tagName] of nestablePatterns) {
    openRe.lastIndex = 0;
    let nestMatch: RegExpExecArray | null;
    while ((nestMatch = openRe.exec(html)) !== null) {
      const offset = nestMatch.index;
      const overlaps = ranges.some(([s, e]) => offset >= s && offset < e);
      if (overlaps) continue;

      const result = extractNestedBlock(html, offset, tagName);
      if (result) {
        const [fullBlock, endPos] = result;
        ranges.push([offset, endPos, fullBlock]);
        openRe.lastIndex = endPos;
      }
    }
  }

  // Sort ranges by start position
  ranges.sort((a, b) => a[0] - b[0]);

  // Build elements list with text between ranges
  let lastIndex = 0;
  for (const [start, end, content] of ranges) {
    if (start < lastIndex) continue; // skip overlapping ranges
    if (start > lastIndex) {
      const between = html.slice(lastIndex, start).trim();
      if (between) elements.push(between);
    }
    elements.push(content);
    lastIndex = end;
  }

  // Trailing text
  if (lastIndex < html.length) {
    const trailing = html.slice(lastIndex).trim();
    if (trailing) elements.push(trailing);
  }

  // If no block elements found, treat entire content as paragraph (preserve inline HTML like links)
  if (elements.length === 0) {
    const text = html.trim();
    if (!text) return [];
    // If it has any visible text content, wrap as paragraph
    const plain = stripTags(text);
    if (plain) {
      const para = serializeParagraph(text);
      return para ? [para] : [];
    }
    return [];
  }

  for (const el of elements) {
    const block = convertElement(el);
    if (block) {
      blocks.push(block);
    } else {
      // Plain text or unrecognized element → paragraph
      // Strip any remaining block-level elements to prevent invalid nesting
      // Also strip orphaned <p>/<\/p> from wpautop contamination:
      // WordPress wraps <p> around VC shortcodes, leaving orphaned tags
      // at content boundaries (e.g. "Text</p>" or "<p>Text")
      const cleaned = stripBlockElements(el)
        .replace(/<\/p>\s*$/i, '')
        .replace(/^\s*<p(?:\s[^>]*)?>/i, '')
        .trim();
      if (cleaned && stripTags(cleaned)) {
        const para = serializeParagraph(cleaned);
        if (para) blocks.push(para);
      }
    }
  }

  return blocks;
}
