import { describe, it, expect } from 'vitest';
import { buildAST } from '../ast-builder';
import { tokenize } from '../tokenizer';

describe('buildAST', () => {
  it('builds a flat single-node tree', () => {
    const tokens = tokenize('[vc_column_text]Hello[/vc_column_text]');
    const ast = buildAST(tokens);
    expect(ast).toHaveLength(1);
    expect(ast[0].tag).toBe('vc_column_text');
    expect(ast[0].content).toBe('Hello');
    expect(ast[0].children).toHaveLength(0);
  });

  it('builds nested tree from row/column/text', () => {
    const tokens = tokenize('[vc_row][vc_column][vc_column_text]Hi[/vc_column_text][/vc_column][/vc_row]');
    const ast = buildAST(tokens);
    expect(ast).toHaveLength(1);
    expect(ast[0].tag).toBe('vc_row');
    expect(ast[0].children).toHaveLength(1);
    expect(ast[0].children[0].tag).toBe('vc_column');
    expect(ast[0].children[0].children).toHaveLength(1);
    expect(ast[0].children[0].children[0].tag).toBe('vc_column_text');
    expect(ast[0].children[0].children[0].content).toBe('Hi');
  });

  it('handles multiple columns in a row', () => {
    const tokens = tokenize(
      '[vc_row][vc_column width="1/2"][vc_column_text]Left[/vc_column_text][/vc_column][vc_column width="1/2"][vc_column_text]Right[/vc_column_text][/vc_column][/vc_row]',
    );
    const ast = buildAST(tokens);
    expect(ast[0].children).toHaveLength(2);
    expect(ast[0].children[0].attrs.width).toBe('1/2');
    expect(ast[0].children[1].attrs.width).toBe('1/2');
  });

  it('handles self-closing tags as children', () => {
    const tokens = tokenize(
      '[vc_row][vc_column][vc_empty_space height="20px"][vc_single_image image="123" img_size="full"][/vc_column][/vc_row]',
    );
    const ast = buildAST(tokens);
    const col = ast[0].children[0];
    expect(col.children).toHaveLength(2);
    expect(col.children[0].tag).toBe('vc_empty_space');
    expect(col.children[0].attrs.height).toBe('20px');
    expect(col.children[1].tag).toBe('vc_single_image');
  });

  it('handles vc_row_inner nesting', () => {
    const tokens = tokenize(
      '[vc_row][vc_column][vc_row_inner][vc_column_inner width="1/2"][vc_column_text]Inner[/vc_column_text][/vc_column_inner][/vc_row_inner][/vc_column][/vc_row]',
    );
    const ast = buildAST(tokens);
    const inner = ast[0].children[0].children[0];
    expect(inner.tag).toBe('vc_row_inner');
    expect(inner.children[0].tag).toBe('vc_column_inner');
  });

  it('handles multiple sequential rows', () => {
    const tokens = tokenize(
      '[vc_row][vc_column][vc_column_text]Row1[/vc_column_text][/vc_column][/vc_row][vc_row][vc_column][vc_column_text]Row2[/vc_column_text][/vc_column][/vc_row]',
    );
    const ast = buildAST(tokens);
    expect(ast).toHaveLength(2);
    expect(ast[0].tag).toBe('vc_row');
    expect(ast[1].tag).toBe('vc_row');
  });
});
