import { describe, it, expect } from 'vitest';
import { parseTopLevelBlocks, extractInnerBlocks } from '../block-parser';
import { computeRecipe, applyRecipe } from '../recipe';
import type { BlockRecipe } from '../recipe';

// -- Fixtures --

const HEADING = '<!-- wp:heading {"level":2} -->\n<h2 class="wp-block-heading">Title</h2>\n<!-- /wp:heading -->';
const PARAGRAPH = '<!-- wp:paragraph -->\n<p>Hello world</p>\n<!-- /wp:paragraph -->';
const IMAGE = '<!-- wp:image {"id":42} -->\n<figure class="wp-block-image"><img src="test.jpg"/></figure>\n<!-- /wp:image -->';
const SEPARATOR = '<!-- wp:separator /-->';
const LIST = '<!-- wp:list -->\n<ul><li>A</li><li>B</li></ul>\n<!-- /wp:list -->';

const COLUMNS = `<!-- wp:columns -->
<div class="wp-block-columns"><!-- wp:column -->
<div class="wp-block-column">${PARAGRAPH}</div>
<!-- /wp:column -->

<!-- wp:column -->
<div class="wp-block-column">${LIST}</div>
<!-- /wp:column --></div>
<!-- /wp:columns -->`;

const GROUP = `<!-- wp:group {"layout":{"type":"constrained"}} -->
<div class="wp-block-group">${HEADING}

${PARAGRAPH}</div>
<!-- /wp:group -->`;

// -- parseTopLevelBlocks --

describe('parseTopLevelBlocks', () => {
  it('parses single block', () => {
    const blocks = parseTopLevelBlocks(HEADING);
    expect(blocks).toHaveLength(1);
    expect(blocks[0].type).toBe('heading');
    expect(blocks[0].index).toBe(0);
    expect(blocks[0].content).toBe(HEADING);
  });

  it('parses multiple blocks', () => {
    const markup = `${HEADING}\n\n${PARAGRAPH}\n\n${IMAGE}`;
    const blocks = parseTopLevelBlocks(markup);
    expect(blocks).toHaveLength(3);
    expect(blocks.map((b) => b.type)).toEqual(['heading', 'paragraph', 'image']);
    expect(blocks.map((b) => b.index)).toEqual([0, 1, 2]);
  });

  it('parses self-closing blocks', () => {
    const markup = `${HEADING}\n\n${SEPARATOR}\n\n${PARAGRAPH}`;
    const blocks = parseTopLevelBlocks(markup);
    expect(blocks).toHaveLength(3);
    expect(blocks[1].type).toBe('separator');
    expect(blocks[1].content).toBe(SEPARATOR);
  });

  it('handles nested blocks (columns) as single top-level block', () => {
    const blocks = parseTopLevelBlocks(COLUMNS);
    expect(blocks).toHaveLength(1);
    expect(blocks[0].type).toBe('columns');
  });

  it('handles nested blocks (group) as single top-level block', () => {
    const blocks = parseTopLevelBlocks(GROUP);
    expect(blocks).toHaveLength(1);
    expect(blocks[0].type).toBe('group');
  });

  it('parses mixed content with nested and flat blocks', () => {
    const markup = `${HEADING}\n\n${COLUMNS}\n\n${PARAGRAPH}`;
    const blocks = parseTopLevelBlocks(markup);
    expect(blocks).toHaveLength(3);
    expect(blocks.map((b) => b.type)).toEqual(['heading', 'columns', 'paragraph']);
  });

  it('returns empty array for empty input', () => {
    expect(parseTopLevelBlocks('')).toEqual([]);
    expect(parseTopLevelBlocks('   ')).toEqual([]);
  });

  it('returns empty array for non-block content', () => {
    expect(parseTopLevelBlocks('<p>Just HTML</p>')).toEqual([]);
  });
});

// -- extractInnerBlocks --

describe('extractInnerBlocks', () => {
  it('extracts inner blocks from columns', () => {
    const blocks = parseTopLevelBlocks(COLUMNS);
    const inner = extractInnerBlocks(blocks[0]);
    expect(inner).toHaveLength(2);
    // First column has a paragraph, second has a list
    expect(inner[0]).toContain('wp:paragraph');
    expect(inner[1]).toContain('wp:list');
  });

  it('extracts inner blocks from group', () => {
    const blocks = parseTopLevelBlocks(GROUP);
    const inner = extractInnerBlocks(blocks[0]);
    expect(inner).toHaveLength(2);
    expect(inner[0]).toContain('wp:heading');
    expect(inner[1]).toContain('wp:paragraph');
  });
});

// -- computeRecipe --

describe('computeRecipe', () => {
  it('returns null when no changes detected', () => {
    const markup = `${HEADING}\n\n${PARAGRAPH}`;
    expect(computeRecipe(markup, markup)).toBeNull();
  });

  it('detects block removal', () => {
    const original = `${HEADING}\n\n${IMAGE}\n\n${PARAGRAPH}`;
    const edited = `${HEADING}\n\n${PARAGRAPH}`;
    const recipe = computeRecipe(original, edited);

    expect(recipe).not.toBeNull();
    expect(recipe!.operations).toHaveLength(1);
    expect(recipe!.operations[0]).toEqual({
      type: 'remove',
      index: 1,
      blockType: 'image',
    });
  });

  it('detects multiple removals', () => {
    const original = `${HEADING}\n\n${IMAGE}\n\n${SEPARATOR}\n\n${PARAGRAPH}`;
    const edited = `${HEADING}\n\n${PARAGRAPH}`;
    const recipe = computeRecipe(original, edited);

    expect(recipe).not.toBeNull();
    expect(recipe!.operations).toHaveLength(2);
    expect(recipe!.operations[0].type).toBe('remove');
    expect(recipe!.operations[0].blockType).toBe('image');
    expect(recipe!.operations[1].type).toBe('remove');
    expect(recipe!.operations[1].blockType).toBe('separator');
  });

  it('detects columns unwrap', () => {
    const original = `${HEADING}\n\n${COLUMNS}\n\n${IMAGE}`;
    // User removed columns wrapper, keeping inner paragraph and list
    const edited = `${HEADING}\n\n${PARAGRAPH}\n\n${LIST}\n\n${IMAGE}`;
    const recipe = computeRecipe(original, edited);

    expect(recipe).not.toBeNull();
    expect(recipe!.operations).toHaveLength(1);
    expect(recipe!.operations[0]).toEqual({
      type: 'unwrap',
      index: 1,
      blockType: 'columns',
    });
  });

  it('detects group unwrap', () => {
    const original = `${GROUP}\n\n${IMAGE}`;
    const edited = `${HEADING}\n\n${PARAGRAPH}\n\n${IMAGE}`;
    const recipe = computeRecipe(original, edited);

    expect(recipe).not.toBeNull();
    expect(recipe!.operations).toHaveLength(1);
    expect(recipe!.operations[0]).toEqual({
      type: 'unwrap',
      index: 0,
      blockType: 'group',
    });
  });

  it('detects combined remove + unwrap', () => {
    const original = `${HEADING}\n\n${IMAGE}\n\n${COLUMNS}`;
    const edited = `${HEADING}\n\n${PARAGRAPH}\n\n${LIST}`;
    const recipe = computeRecipe(original, edited);

    expect(recipe).not.toBeNull();
    expect(recipe!.operations).toHaveLength(2);
    // Image removed
    const removeOp = recipe!.operations.find((op) => op.type === 'remove');
    expect(removeOp).toBeDefined();
    expect(removeOp!.blockType).toBe('image');
    // Columns unwrapped
    const unwrapOp = recipe!.operations.find((op) => op.type === 'unwrap');
    expect(unwrapOp).toBeDefined();
    expect(unwrapOp!.blockType).toBe('columns');
  });

  it('returns null for empty input', () => {
    expect(computeRecipe('', '')).toBeNull();
  });
});

// -- applyRecipe --

describe('applyRecipe', () => {
  it('applies remove operation', () => {
    const target = `${HEADING}\n\n${IMAGE}\n\n${PARAGRAPH}`;
    const recipe: BlockRecipe = {
      version: 1,
      operations: [{ type: 'remove', index: 1, blockType: 'image' }],
    };
    const result = applyRecipe(target, recipe);

    expect(result).toContain('wp:heading');
    expect(result).not.toContain('wp:image');
    expect(result).toContain('wp:paragraph');
  });

  it('applies unwrap operation on columns', () => {
    const target = `${HEADING}\n\n${COLUMNS}\n\n${IMAGE}`;
    const recipe: BlockRecipe = {
      version: 1,
      operations: [{ type: 'unwrap', index: 1, blockType: 'columns' }],
    };
    const result = applyRecipe(target, recipe);

    expect(result).toContain('wp:heading');
    expect(result).not.toContain('wp:columns');
    expect(result).not.toContain('wp:column');
    expect(result).toContain('wp:paragraph');
    expect(result).toContain('wp:list');
    expect(result).toContain('wp:image');
  });

  it('applies multiple operations', () => {
    const target = `${HEADING}\n\n${IMAGE}\n\n${COLUMNS}\n\n${SEPARATOR}`;
    const recipe: BlockRecipe = {
      version: 1,
      operations: [
        { type: 'remove', index: 1, blockType: 'image' },
        { type: 'unwrap', index: 2, blockType: 'columns' },
        { type: 'remove', index: 3, blockType: 'separator' },
      ],
    };
    const result = applyRecipe(target, recipe);

    expect(result).toContain('wp:heading');
    expect(result).not.toContain('wp:image');
    expect(result).not.toContain('wp:columns');
    expect(result).toContain('wp:paragraph');
    expect(result).toContain('wp:list');
    expect(result).not.toContain('wp:separator');
  });

  it('handles recipe with no matching indices gracefully', () => {
    const target = `${HEADING}\n\n${PARAGRAPH}`;
    const recipe: BlockRecipe = {
      version: 1,
      operations: [{ type: 'remove', index: 5, blockType: 'image' }],
    };
    const result = applyRecipe(target, recipe);
    // No block at index 5, so nothing removed
    expect(result).toContain('wp:heading');
    expect(result).toContain('wp:paragraph');
  });

  it('returns empty string for empty target', () => {
    const recipe: BlockRecipe = {
      version: 1,
      operations: [{ type: 'remove', index: 0, blockType: 'heading' }],
    };
    expect(applyRecipe('', recipe)).toBe('');
  });

  it('roundtrip: compute recipe from edit, apply to different post', () => {
    // Post A: heading + image + columns + paragraph
    const postA = `${HEADING}\n\n${IMAGE}\n\n${COLUMNS}\n\n${SEPARATOR}`;
    // User edits post A: removes image, unwraps columns, removes separator
    const postAEdited = `${HEADING}\n\n${PARAGRAPH}\n\n${LIST}`;

    const recipe = computeRecipe(postA, postAEdited);
    expect(recipe).not.toBeNull();

    // Post B has same structure but different text (simulated by same blocks)
    const postB = `${HEADING}\n\n${IMAGE}\n\n${COLUMNS}\n\n${SEPARATOR}`;
    const result = applyRecipe(postB, recipe!);

    // Should have heading + unwrapped paragraph + list, no image or separator
    expect(result).toContain('wp:heading');
    expect(result).not.toContain('wp:image');
    expect(result).not.toContain('wp:columns');
    expect(result).toContain('wp:paragraph');
    expect(result).toContain('wp:list');
    expect(result).not.toContain('wp:separator');
  });
});
