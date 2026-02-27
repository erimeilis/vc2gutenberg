/**
 * Block Recipe — structural diff at block level.
 *
 * A recipe captures user edits (removing blocks, unwrapping columns)
 * so they can be replayed on other posts with the same fingerprint.
 */

import { parseTopLevelBlocks, extractInnerBlocks } from './block-parser';
import type { ParsedBlock } from './block-parser';

export interface BlockRecipe {
  version: 1;
  operations: RecipeOperation[];
}

export type RecipeOperation =
  | { type: 'remove'; index: number; blockType: string }
  | { type: 'unwrap'; index: number; blockType: string };

/**
 * Compute a recipe by diffing original markup against user-edited markup.
 *
 * Walks original blocks in order. For each:
 *  - If the block type appears at the expected position in edited → keep (no op)
 *  - If the block is missing entirely from edited → `remove`
 *  - If a columns/group block is missing but its inner blocks appear → `unwrap`
 *
 * Returns null if no operations detected (no structural difference).
 */
export function computeRecipe(original: string, edited: string): BlockRecipe | null {
  const origBlocks = parseTopLevelBlocks(original);
  const editedBlocks = parseTopLevelBlocks(edited);

  if (origBlocks.length === 0) return null;

  const operations: RecipeOperation[] = [];
  const editedTypes = editedBlocks.map((b) => b.type);

  // Build a set of block types that appear in the edited version for quick lookup
  const editedTypeSet = new Set(editedTypes);

  // Track which edited blocks have been "consumed" by matching
  const editedConsumed = new Array(editedBlocks.length).fill(false);
  let editedCursor = 0;

  for (const origBlock of origBlocks) {
    // Try to match this original block at or after the cursor in edited
    let matched = false;
    for (let i = editedCursor; i < editedBlocks.length; i++) {
      if (!editedConsumed[i] && editedBlocks[i].type === origBlock.type) {
        editedConsumed[i] = true;
        editedCursor = i + 1;
        matched = true;
        break;
      }
    }

    if (matched) continue;

    // Block wasn't found — check if it's an unwrap candidate
    if (origBlock.type === 'columns' || origBlock.type === 'group') {
      const innerBlocks = extractInnerBlocks(origBlock);
      const innerTypes = innerBlocks.map((content) => {
        const parsed = parseTopLevelBlocks(content);
        return parsed.length > 0 ? parsed[0].type : null;
      }).filter(Boolean) as string[];

      // Check if the inner block types appear in the unconsumed edited blocks
      const hasInnerInEdited = innerTypes.length > 0 && innerTypes.some((t) => editedTypeSet.has(t));

      if (hasInnerInEdited) {
        operations.push({
          type: 'unwrap',
          index: origBlock.index,
          blockType: origBlock.type,
        });
        // Consume the matching edited blocks for the inner content
        for (const innerType of innerTypes) {
          for (let i = 0; i < editedBlocks.length; i++) {
            if (!editedConsumed[i] && editedBlocks[i].type === innerType) {
              editedConsumed[i] = true;
              break;
            }
          }
        }
        continue;
      }
    }

    // Block is simply removed
    operations.push({
      type: 'remove',
      index: origBlock.index,
      blockType: origBlock.type,
    });
  }

  if (operations.length === 0) return null;

  return { version: 1, operations };
}

/**
 * Apply a recipe to target markup, producing modified output.
 *
 * Operations are applied in reverse index order to keep indices stable.
 * - `remove` — splice out the block at that index
 * - `unwrap` — replace the block with its inner blocks (columns → children)
 */
export function applyRecipe(target: string, recipe: BlockRecipe): string {
  const blocks = parseTopLevelBlocks(target);

  if (blocks.length === 0) return target;

  // Sort operations by index descending so removals don't shift later indices
  const ops = [...recipe.operations].sort((a, b) => b.index - a.index);

  // We'll rebuild from the original string, tracking replacements
  // Build a map of index → operation
  const opMap = new Map<number, RecipeOperation>();
  for (const op of ops) {
    opMap.set(op.index, op);
  }

  // Process blocks and build result parts
  const resultParts: string[] = [];
  let lastEnd = 0;

  for (const block of blocks) {
    const op = opMap.get(block.index);

    // Text between blocks
    const blockStart = target.indexOf(block.content, lastEnd);
    if (blockStart === -1) continue;

    if (blockStart > lastEnd) {
      const between = target.slice(lastEnd, blockStart);
      // Only include inter-block whitespace if we're not removing the block
      if (!op || op.type !== 'remove') {
        resultParts.push(between);
      } else {
        // Still include whitespace but trimmed
        const trimmed = between.replace(/\n+/g, '\n');
        if (trimmed.trim()) resultParts.push(trimmed);
      }
    }

    if (!op) {
      // Keep block as-is
      resultParts.push(block.content);
    } else if (op.type === 'remove') {
      // Skip block entirely
    } else if (op.type === 'unwrap') {
      // Replace with inner blocks
      const innerContents = extractInnerBlocks(block);
      resultParts.push(innerContents.join('\n\n'));
    }

    lastEnd = blockStart + block.content.length;
  }

  // Trailing content
  if (lastEnd < target.length) {
    resultParts.push(target.slice(lastEnd));
  }

  return resultParts.join('').replace(/\n{3,}/g, '\n\n').trim();
}
