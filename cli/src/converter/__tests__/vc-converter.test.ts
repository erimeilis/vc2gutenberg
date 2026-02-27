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

  it('unwraps <p> inside vc_message to prevent nesting', () => {
    const ast = buildAST(tokenize(
      '[vc_row][vc_column][vc_message]<p class="rvcab"><span lang="RU">Warning text here.</span></p>[/vc_message][/vc_column][/vc_row]',
    ));
    const result = convertToGutenberg(ast);
    expect(result.blocks).toContain('vc-legacy-message');
    expect(result.blocks).toContain('Warning text here.');
    // Must NOT have nested <p> tags
    expect(result.blocks).not.toMatch(/<p[^>]*>\s*<p/);
  });

  it('splits vc_message with block-level content into proper blocks', () => {
    const ast = buildAST(tokenize(
      '[vc_row][vc_column][vc_message message_box_color="vista_blue"]<strong>Title</strong> Intro text:<ul><li>Item one</li><li>Item two</li></ul>Closing text.[/vc_message][/vc_column][/vc_row]',
    ));
    const result = convertToGutenberg(ast);
    // List must be a separate wp:list block, not inside a <p>
    expect(result.blocks).toContain('wp:list');
    // Extract individual paragraph blocks and verify none contain <ul>
    const pBlocks = result.blocks.match(/<!-- wp:paragraph[\s\S]*?<!-- \/wp:paragraph -->/g) || [];
    for (const pb of pBlocks) {
      expect(pb).not.toContain('<ul');
    }
    // Legacy class should be on the first paragraph
    expect(result.blocks).toContain('vc-legacy-message--vista_blue');
    expect(result.blocks).toContain('Title');
    expect(result.blocks).toContain('Item one');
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

  // --- Column stripping for unresolved images ---

  it('unwraps columns when one column has only unresolved image', () => {
    const ast = buildAST(tokenize(
      '[vc_row][vc_column width="1/2"][vc_column_text]<p>Content</p>[/vc_column_text][/vc_column][vc_column width="1/2"][vc_single_image image="999" img_size="full"][/vc_column][/vc_row]',
    ));
    // No attachment URLs provided → image will be unresolved
    const result = convertToGutenberg(ast);
    // Should NOT have columns wrapper — only the content column remains
    expect(result.blocks).not.toContain('wp:columns');
    expect(result.blocks).not.toContain('wp:column');
    expect(result.blocks).toContain('wp:paragraph');
    expect(result.blocks).toContain('Content');
  });

  it('unwraps columns when one column is empty after thumbnail stripping', () => {
    const ast = buildAST(tokenize(
      '[vc_row][vc_column width="1/2"][vc_column_text]<p>Article text</p>[/vc_column_text][/vc_column][vc_column width="1/2"][vc_single_image image="500" img_size="full"][/vc_column][/vc_row]',
    ));
    // Image matches thumbnail → gets stripped → column is empty
    const result = convertToGutenberg(ast, { thumbnailId: 500 });
    expect(result.blocks).not.toContain('wp:columns');
    expect(result.blocks).toContain('Article text');
  });

  it('keeps columns when both have real content', () => {
    const ast = buildAST(tokenize(
      '[vc_row][vc_column width="1/2"][vc_column_text]<p>Left</p>[/vc_column_text][/vc_column][vc_column width="1/2"][vc_column_text]<p>Right</p>[/vc_column_text][/vc_column][/vc_row]',
    ));
    const result = convertToGutenberg(ast);
    expect(result.blocks).toContain('wp:columns');
    expect(result.blocks).toContain('Left');
    expect(result.blocks).toContain('Right');
  });

  // --- wpautop orphaned tag handling ---

  it('handles wpautop <p> wrapping around VC shortcodes', () => {
    // WordPress wpautop wraps <p> around content including VC shortcodes:
    // <p>[vc_row][vc_column][vc_column_text]Text1</p><p>Text2</p><p>Text3[/vc_column_text][/vc_column][/vc_row]</p>
    const input = '<p>[vc_row][vc_column][vc_column_text]First paragraph.</p><p>Second paragraph.</p><p>Third paragraph.[/vc_column_text][/vc_column][/vc_row]</p>';
    const ast = buildAST(tokenize(input));
    const result = convertToGutenberg(ast);
    // Should produce 3 valid paragraphs without nested/double <p> tags
    expect(result.blocks).not.toContain('</p></p>');
    expect(result.blocks).not.toContain('<p><p>');
    expect(result.blocks).toContain('First paragraph.');
    expect(result.blocks).toContain('Second paragraph.');
    expect(result.blocks).toContain('Third paragraph.');
  });

  it('skips entire row when all columns are empty/unresolved', () => {
    const ast = buildAST(tokenize(
      '[vc_row][vc_column width="1/2"][vc_single_image image="100" img_size="full"][/vc_column][vc_column width="1/2"][vc_single_image image="200" img_size="full"][/vc_column][/vc_row]',
    ));
    // Both images unresolved → all columns are "empty" → row skipped
    const result = convertToGutenberg(ast);
    expect(result.blocks).not.toContain('wp:columns');
    // Row is fully skipped — no content at all
    expect(result.blocks.trim()).toBe('');
  });
});
