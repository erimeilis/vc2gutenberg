/**
 * VC-to-Gutenberg converter - walks the VC AST and produces Gutenberg markup.
 *
 * Implements mapping rules from design doc Section 4.1:
 * - vc_row with 1 column → unwrap (no columns block)
 * - vc_row with N columns → core/columns
 * - vc_column_text → delegate to splitHTMLToBlocks()
 * - vc_empty_space → skip
 * - vc_message → paragraph with legacy class
 * - vc_tta_accordion → flag for review
 * - vc_single_image → check thumbnail, flag or convert
 * - vc_text_separator → core/separator
 * - vc_separator → core/separator
 * - vc_btn / vc_button → core/button
 * - vc_video → core/embed
 */

import type { VCNode } from '../parser/types';
import type { ConversionResult, ConversionFlag, ConversionOptions } from './types';
import {
  serializeParagraph,
  serializeHeading,
  serializeColumn,
  serializeColumns,
  serializeImage,
  serializeSeparator,
  serializeList,
  serializeButton,
  serializeEmbed,
} from './gutenberg-serializer';
import { splitHTMLToBlocks } from './html-splitter';

// Column width fraction → percentage mapping
const WIDTH_MAP: Record<string, string> = {
  '1/2': '50',
  '1/3': '33.33',
  '2/3': '66.66',
  '1/4': '25',
  '3/4': '75',
  '1/6': '16.66',
  '5/6': '83.33',
};

/**
 * Decode base64 or URL-encoded content that VC sometimes stores in vc_raw_html.
 */
function decodeRawContent(content: string): string {
  let result = content.trim();

  // Try base64 decode
  if (/^[A-Za-z0-9+/=\s]+$/.test(result) && result.length > 20) {
    try {
      const decoded = Buffer.from(result, 'base64').toString('utf-8');
      // Validate it looks like HTML/text (not binary)
      if (decoded.includes('<') || decoded.includes('&') || /\w/.test(decoded)) {
        result = decoded;
      }
    } catch {
      // Not valid base64, fall through
    }
  }

  // Try URL decode (handles double-encoding: base64-wrapped URL-encoded content)
  try {
    const decoded = decodeURIComponent(result);
    if (decoded !== result) {
      result = decoded;
    }
  } catch {
    // Not URL encoded
  }

  return result;
}

function resolveWidth(width?: string): string | undefined {
  if (!width) return undefined;
  return WIDTH_MAP[width] || width;
}

/**
 * Check if a column's converted blocks are effectively empty.
 * A column is "empty" if it has no blocks, or only contains
 * unresolved image placeholders (vc-legacy-missing-image).
 */
function isColumnEmpty(blocks: string[]): boolean {
  if (blocks.length === 0) return true;
  return blocks.every((b) => b.includes('vc-legacy-missing-image'));
}

function convertNode(
  node: VCNode,
  flags: ConversionFlag[],
  options: ConversionOptions,
): string[] {
  const blocks: string[] = [];

  switch (node.tag) {
    case 'vc_row':
    case 'vc_row_inner': {
      const columns = node.children.filter(
        (c) => c.tag === 'vc_column' || c.tag === 'vc_column_inner',
      );

      if (columns.length === 1) {
        // Single column → unwrap, no columns block
        const col = columns[0];
        for (const child of col.children) {
          blocks.push(...convertNode(child, flags, options));
        }
      } else if (columns.length > 1) {
        // Convert each column's children first
        const convertedColumns = columns.map((col) => {
          const innerBlocks: string[] = [];
          for (const child of col.children) {
            innerBlocks.push(...convertNode(child, flags, options));
          }
          return { col, innerBlocks };
        });

        // Filter out columns that are empty or contain only unresolved images
        const substantive = convertedColumns.filter(
          ({ innerBlocks }) => !isColumnEmpty(innerBlocks),
        );

        if (substantive.length === 0) {
          // All columns were empty/image-only — skip entire row
          break;
        } else if (substantive.length === 1) {
          // Only one column has real content → unwrap (no columns block)
          blocks.push(...substantive[0].innerBlocks);
        } else {
          // Multiple substantive columns → core/columns
          const serializedCols = substantive.map(({ col, innerBlocks }) => {
            const width = resolveWidth(col.attrs.width);
            return serializeColumn(innerBlocks.join('\n\n'), width);
          });
          blocks.push(serializeColumns(serializedCols));
        }
      }
      break;
    }

    case 'vc_column':
    case 'vc_column_inner':
      // Columns are handled by their parent row
      for (const child of node.children) {
        blocks.push(...convertNode(child, flags, options));
      }
      break;

    case 'vc_column_text':
    case '_text':
      // Delegate HTML content to the splitter
      if (node.content) {
        blocks.push(...splitHTMLToBlocks(node.content));
      }
      break;

    case 'vc_empty_space':
      // Skip entirely
      break;

    case 'vc_message': {
      const color = node.attrs.message_box_color || 'info';
      const className = `vc-legacy-message vc-legacy-message--${color}`;
      let text = (node.content || '').trim();
      // Unwrap <p> wrapper to prevent nesting inside serializeParagraph
      const pMatch = text.match(/^<p[^>]*>([\s\S]*)<\/p>$/i);
      if (pMatch) {
        text = pMatch[1].trim();
      }
      // If content has block-level elements (lists, headings, tables),
      // delegate to splitHTMLToBlocks to avoid invalid nesting inside <p>
      if (/<(?:ul|ol|h[1-6]|table|blockquote|div)[^>]*>/i.test(text)) {
        const msgBlocks = splitHTMLToBlocks(text);
        // Add legacy class to the first paragraph block
        for (let i = 0; i < msgBlocks.length; i++) {
          if (msgBlocks[i].includes('wp:paragraph -->')) {
            msgBlocks[i] = msgBlocks[i]
              .replace('wp:paragraph -->', `wp:paragraph {"className":"${className}"} -->`)
              .replace(/^(<!-- wp:paragraph[^>]*-->\n<p)/, `$1 class="${className}"`);
            break;
          }
        }
        blocks.push(...msgBlocks);
      } else {
        blocks.push(serializeParagraph(text, { className }));
      }
      break;
    }

    case 'vc_tta_accordion':
    case 'vc_tta_tabs':
    case 'vc_tta_tour': {
      // Flag for manual review, but still convert inner content
      flags.push({
        type: 'accordion',
        description: `${node.tag} found - requires manual review`,
        data: { tag: node.tag },
      });

      // Convert sections inside accordion/tabs
      for (const section of node.children) {
        if (section.tag === 'vc_tta_section') {
          const title = section.attrs.title;
          if (title) {
            blocks.push(serializeHeading(title, 3));
          }
          for (const child of section.children) {
            blocks.push(...convertNode(child, flags, options));
          }
        }
      }
      break;
    }

    case 'vc_single_image': {
      const imageId = parseInt(node.attrs.image || '0');

      // If image matches the post thumbnail, skip it
      if (options.thumbnailId && imageId === options.thumbnailId) {
        break;
      }

      const imageUrl = options.attachmentUrls?.get(imageId);

      if (!imageUrl) {
        // Flag for review when URL couldn't be resolved
        flags.push({
          type: 'image',
          description: `Image ID ${imageId} needs URL resolution`,
          data: { imageId, imgSize: node.attrs.img_size },
        });
      }

      blocks.push(serializeImage({
        id: imageId,
        url: imageUrl || '',
        alt: node.attrs.alt || '',
      }));
      break;
    }

    case 'vc_text_separator':
    case 'vc_separator':
      blocks.push(serializeSeparator());
      break;

    case 'vc_btn':
    case 'vc_button': {
      const text = node.attrs.title || node.content || 'Button';
      const url = node.attrs.link || node.attrs.url || '#';
      blocks.push(serializeButton(text, url));
      break;
    }

    case 'vc_video': {
      const url = node.attrs.link || node.attrs.url || '';
      if (url) {
        blocks.push(serializeEmbed(url));
      }
      break;
    }

    case 'vc_raw_html':
    case 'vc_raw_js': {
      // Decode base64 or URL-encoded content, then pass through
      if (node.content) {
        const decoded = decodeRawContent(node.content);
        blocks.push(...splitHTMLToBlocks(decoded));
      }
      break;
    }

    case 'vc_basic_grid':
    case 'vc_masonry_grid': {
      // If grid has explicit post IDs in "include", convert to a list of page links
      const includeAttr = node.attrs.include || '';
      const postIds = includeAttr
        .split(',')
        .map((s: string) => parseInt(s.trim()))
        .filter((id: number) => id > 0);

      if (postIds.length > 0 && options.postLinks) {
        const linkItems: string[] = [];
        for (const id of postIds) {
          const link = options.postLinks.get(id);
          if (link) {
            linkItems.push(`<a href="${link.url}">${link.title}</a>`);
          }
        }
        if (linkItems.length > 0) {
          blocks.push(serializeList(linkItems));
          break;
        }
      }

      // No include IDs or couldn't resolve — flag for removal
      flags.push({
        type: 'grid_item',
        description: `${node.tag} found - likely archive template, flag for removal`,
        data: { tag: node.tag },
      });
      break;
    }

    case 'vc_gitem':
    case 'vc_gitem_post_title':
    case 'vc_gitem_post_excerpt':
    case 'vc_gitem_image': {
      // Grid sub-items are handled by vc_basic_grid parent — flag for removal
      flags.push({
        type: 'grid_item',
        description: `${node.tag} found - likely archive template, flag for removal`,
        data: { tag: node.tag },
      });
      break;
    }

    default: {
      // Unknown tag → try to convert children, flag if content-bearing
      if (node.content) {
        blocks.push(...splitHTMLToBlocks(node.content));
      }
      for (const child of node.children) {
        blocks.push(...convertNode(child, flags, options));
      }
      break;
    }
  }

  return blocks;
}

/**
 * Extract all attachment IDs referenced in the AST (for batch URL resolution).
 */
export function extractImageIds(ast: VCNode[]): number[] {
  const ids: number[] = [];
  function walk(nodes: VCNode[]) {
    for (const node of nodes) {
      if (node.tag === 'vc_single_image') {
        const id = parseInt(node.attrs.image || '0');
        if (id > 0) ids.push(id);
      }
      if (node.children.length > 0) walk(node.children);
    }
  }
  walk(ast);
  return ids;
}

/**
 * Extract all post IDs referenced in vc_basic_grid/vc_masonry_grid "include" attrs.
 */
export function extractGridPostIds(ast: VCNode[]): number[] {
  const ids: number[] = [];
  function walk(nodes: VCNode[]) {
    for (const node of nodes) {
      if ((node.tag === 'vc_basic_grid' || node.tag === 'vc_masonry_grid') && node.attrs.include) {
        for (const s of node.attrs.include.split(',')) {
          const id = parseInt(s.trim());
          if (id > 0) ids.push(id);
        }
      }
      if (node.children.length > 0) walk(node.children);
    }
  }
  walk(ast);
  return ids;
}

export function convertToGutenberg(
  ast: VCNode[],
  options: ConversionOptions = {},
): ConversionResult {
  const flags: ConversionFlag[] = [];
  const allBlocks: string[] = [];

  for (const node of ast) {
    try {
      allBlocks.push(...convertNode(node, flags, options));
    } catch (err) {
      flags.push({
        type: 'conversion_error',
        description: `Error converting ${node.tag}: ${err instanceof Error ? err.message : String(err)}`,
        data: { tag: node.tag },
      });
    }
  }

  const blocks = allBlocks.join('\n\n');

  if (!blocks.trim()) {
    flags.push({
      type: 'empty_post',
      description: 'Conversion produced no content',
    });
  }

  return { blocks, flags };
}
