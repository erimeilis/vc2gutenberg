/**
 * HTML content splitter - converts raw HTML into Gutenberg blocks.
 *
 * Splits HTML by block-level elements and maps each to the appropriate
 * Gutenberg serializer function. Handles headings, paragraphs, lists,
 * tables (including VC table_offer pattern), and plain text.
 */

import {
  serializeParagraph,
  serializeHeading,
  serializeList,
} from './gutenberg-serializer';

// Regex to split HTML into block-level chunks.
// Uses a greedy match for table/blockquote to capture nested content, and
// lazy match for simpler elements.
const BLOCK_ELEMENT_RE = /(<table[^>]*>[\s\S]*?<\/table>|<blockquote[^>]*>[\s\S]*?<\/blockquote>|<(?:h[1-6]|p|ul|ol|div|figure)[^>]*>[\s\S]*?<\/(?:h[1-6]|p|ul|ol|div|figure)>|<(?:img|hr|br)[^>]*\/?>)/gi;

// Match heading tags
const HEADING_RE = /^<h([1-6])[^>]*>([\s\S]*?)<\/h\1>$/i;

// Match paragraph tags
const PARAGRAPH_RE = /^<p[^>]*>([\s\S]*?)<\/p>$/i;

// Match unordered list
const UL_RE = /^<ul[^>]*>([\s\S]*?)<\/ul>$/i;

// Match ordered list
const OL_RE = /^<ol[^>]*>([\s\S]*?)<\/ol>$/i;

// Match list items
const LI_RE = /<li[^>]*>([\s\S]*?)<\/li>/gi;

// Match table with table_offer class
const TABLE_OFFER_RE = /^<table[^>]*class="[^"]*table_offer[^"]*"[^>]*>([\s\S]*?)<\/table>$/i;

// Match table (general)
const TABLE_RE = /^<table[^>]*>([\s\S]*?)<\/table>$/i;

// Match links in table cells
const LINK_RE = /<a[^>]*>([\s\S]*?)<\/a>/gi;

function extractListItems(html: string): string[] {
  const items: string[] = [];
  let match: RegExpExecArray | null;
  LI_RE.lastIndex = 0;
  while ((match = LI_RE.exec(html)) !== null) {
    items.push(match[1].trim());
  }
  return items;
}

function extractTableOfferItems(tableHtml: string): string[] {
  const items: string[] = [];
  let match: RegExpExecArray | null;
  LINK_RE.lastIndex = 0;
  while ((match = LINK_RE.exec(tableHtml)) !== null) {
    items.push(match[1].trim());
  }
  return items.length > 0 ? items : ['(empty table)'];
}

function stripTags(html: string): string {
  return html.replace(/<[^>]+>/g, '').trim();
}

function convertElement(html: string): string | null {
  const trimmed = html.trim();
  if (!trimmed) return null;

  // Heading
  let match = HEADING_RE.exec(trimmed);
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

  // Table with table_offer class → convert to nav-table list
  match = TABLE_OFFER_RE.exec(trimmed);
  if (match) {
    const items = extractTableOfferItems(match[1]);
    return serializeList(items, { className: 'vc-legacy-nav-table' });
  }

  // Generic table → paragraph fallback
  match = TABLE_RE.exec(trimmed);
  if (match) {
    const text = stripTags(match[1]);
    return text ? serializeParagraph(text) : null;
  }

  return null;
}

export function splitHTMLToBlocks(html: string): string[] {
  if (!html || !html.trim()) return [];

  const blocks: string[] = [];
  const elements: string[] = [];

  // Extract block-level elements
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  BLOCK_ELEMENT_RE.lastIndex = 0;

  while ((match = BLOCK_ELEMENT_RE.exec(html)) !== null) {
    // Text between block elements
    if (match.index > lastIndex) {
      const between = html.slice(lastIndex, match.index).trim();
      if (between) elements.push(between);
    }
    elements.push(match[0]);
    lastIndex = match.index + match[0].length;
  }

  // Trailing text
  if (lastIndex < html.length) {
    const trailing = html.slice(lastIndex).trim();
    if (trailing) elements.push(trailing);
  }

  // If no block elements found, treat entire content as text
  if (elements.length === 0) {
    const text = stripTags(html).trim();
    if (text) return [serializeParagraph(text)];
    return [];
  }

  for (const el of elements) {
    const block = convertElement(el);
    if (block) {
      blocks.push(block);
    } else {
      // Plain text or unrecognized element → paragraph
      const text = stripTags(el).trim();
      if (text) {
        blocks.push(serializeParagraph(text));
      }
    }
  }

  return blocks;
}
