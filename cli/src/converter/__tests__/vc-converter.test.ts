import { describe, it, expect } from 'vitest';
import { convertToGutenberg } from '../vc-converter';
import { tokenize, buildAST } from '../../parser';

describe('convertToGutenberg', () => {
  it('converts row with two columns to core/columns', () => {
    const ast = buildAST(tokenize(
      '[vc_row][vc_column width="1/2"][vc_column_text]<p>Left</p>[/vc_column_text][/vc_column][vc_column width="1/2"][vc_column_text]<p>Right</p>[/vc_column_text][/vc_column][/vc_row]',
    ));
    const result = convertToGutenberg(ast);
    expect(result.blocks).toContain('wp:columns');
    expect(result.blocks).toContain('wp:column');
    expect(result.blocks).toContain('Left');
    expect(result.blocks).toContain('Right');
  });

  it('unwraps single-column rows', () => {
    const ast = buildAST(tokenize(
      '[vc_row][vc_column][vc_column_text]<p>Full width</p>[/vc_column_text][/vc_column][/vc_row]',
    ));
    const result = convertToGutenberg(ast);
    expect(result.blocks).not.toContain('wp:columns');
    expect(result.blocks).toContain('wp:paragraph');
    expect(result.blocks).toContain('Full width');
  });

  it('removes vc_empty_space', () => {
    const ast = buildAST(tokenize(
      '[vc_row][vc_column][vc_empty_space height="20px"][vc_column_text]<p>Text</p>[/vc_column_text][/vc_column][/vc_row]',
    ));
    const result = convertToGutenberg(ast);
    expect(result.blocks).not.toContain('20px');
    expect(result.blocks).toContain('Text');
  });

  it('converts vc_message to paragraph with class', () => {
    const ast = buildAST(tokenize(
      '[vc_row][vc_column][vc_message message_box_color="vista_blue"]Important info[/vc_message][/vc_column][/vc_row]',
    ));
    const result = convertToGutenberg(ast);
    expect(result.blocks).toContain('vc-legacy-message--vista_blue');
    expect(result.blocks).toContain('Important info');
  });

  it('flags accordions for review', () => {
    const ast = buildAST(tokenize(
      '[vc_row][vc_column][vc_tta_accordion][vc_tta_section title="Q1"][vc_column_text]Answer 1[/vc_column_text][/vc_tta_section][/vc_tta_accordion][/vc_column][/vc_row]',
    ));
    const result = convertToGutenberg(ast);
    expect(result.flags).toHaveLength(1);
    expect(result.flags[0].type).toBe('accordion');
  });

  it('converts vc_text_separator to separator', () => {
    const ast = buildAST(tokenize(
      '[vc_row][vc_column][vc_text_separator title="Section"][/vc_column][/vc_row]',
    ));
    const result = convertToGutenberg(ast);
    expect(result.blocks).toContain('wp:separator');
  });

  it('flags images for review', () => {
    const ast = buildAST(tokenize(
      '[vc_row][vc_column][vc_single_image image="500" img_size="full"][/vc_column][/vc_row]',
    ));
    const result = convertToGutenberg(ast, { thumbnailId: 999 });
    expect(result.flags.some((f) => f.type === 'image')).toBe(true);
  });

  it('removes images matching thumbnail', () => {
    const ast = buildAST(tokenize(
      '[vc_row][vc_column][vc_single_image image="500" img_size="full"][/vc_column][/vc_row]',
    ));
    const result = convertToGutenberg(ast, { thumbnailId: 500 });
    expect(result.blocks).not.toContain('wp:image');
  });

  it('handles multiple sequential rows', () => {
    const ast = buildAST(tokenize(
      '[vc_row][vc_column][vc_column_text]<h2>Title</h2>[/vc_column_text][/vc_column][/vc_row][vc_row][vc_column][vc_column_text]<p>Body</p>[/vc_column_text][/vc_column][/vc_row]',
    ));
    const result = convertToGutenberg(ast);
    expect(result.blocks).toContain('wp:heading');
    expect(result.blocks).toContain('wp:paragraph');
  });
});
