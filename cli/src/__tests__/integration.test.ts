/**
 * End-to-end integration tests for the VC-to-Gutenberg pipeline.
 *
 * Tests the full flow: VC shortcode → parse → AST → fingerprint → convert → Gutenberg output.
 * Uses real-world CompMaster content samples as fixtures.
 */

import { describe, it, expect } from 'vitest';
import { tokenize } from '../parser/tokenizer';
import { buildAST } from '../parser/ast-builder';
import { fingerprint, fingerprintReadable } from '../fingerprint';
import { convertToGutenberg } from '../converter/vc-converter';

// Real-world CompMaster content fixtures
const FIXTURES = {
  servicePageSimple: `[vc_row][vc_column width="1/2"][vc_empty_space height="20px"][vc_column_text]
<h2>Замена оперативной памяти</h2>
<p>Текст описания услуги.</p>
[/vc_column_text][/vc_column][vc_column width="1/2"][vc_empty_space height="20px"][vc_single_image image="39700" img_size="full" alignment="center"][/vc_column][/vc_row]`,

  servicePageWithMessage: `[vc_row][vc_column][vc_column_text]
<h2>Ремонт компьютеров</h2>
<p>Описание ремонта.</p>
[/vc_column_text][vc_message]Оперативная память – это набор модулей.[/vc_message][/vc_column][/vc_row]`,

  twoColumnLayout: `[vc_row][vc_column width="1/3"][vc_column_text]
<h3>Колонка 1</h3>
<p>Текст первой колонки.</p>
[/vc_column_text][/vc_column][vc_column width="1/3"][vc_column_text]
<h3>Колонка 2</h3>
<p>Текст второй колонки.</p>
[/vc_column_text][/vc_column][vc_column width="1/3"][vc_column_text]
<h3>Колонка 3</h3>
<p>Текст третьей колонки.</p>
[/vc_column_text][/vc_column][/vc_row]`,

  accordionContent: `[vc_row][vc_column][vc_tta_accordion][vc_tta_section title="Вопрос 1"][vc_column_text]Ответ 1[/vc_column_text][/vc_tta_section][vc_tta_section title="Вопрос 2"][vc_column_text]Ответ 2[/vc_column_text][/vc_tta_section][/vc_tta_accordion][/vc_column][/vc_row]`,

  singleColumnWithImage: `[vc_row][vc_column][vc_column_text]
<h2>Заголовок</h2>
<p>Текст.</p>
[/vc_column_text][vc_single_image image="12345" img_size="large"][/vc_column][/vc_row]`,

  emptySpaceOnly: `[vc_row][vc_column][vc_empty_space height="40px"][/vc_column][/vc_row]`,

  complexNestedContent: `[vc_row][vc_column width="1/2"][vc_column_text]
<h2>Замена матрицы ноутбука</h2>
<p>При повреждении экрана ноутбука требуется замена матрицы.</p>
<ul>
<li>Замена матрицы ноутбука</li>
<li>Замена шлейфа матрицы</li>
<li>Замена инвертора</li>
</ul>
[/vc_column_text][/vc_column][vc_column width="1/2"][vc_empty_space height="30px"][vc_single_image image="45678" img_size="full"][/vc_column][/vc_row][vc_row][vc_column][vc_column_text]
<h3>Стоимость</h3>
<table class="table_offer">
<tr><td>Замена матрицы</td><td>от 1500 грн</td></tr>
<tr><td>Замена шлейфа</td><td>от 500 грн</td></tr>
</table>
[/vc_column_text][/vc_column][/vc_row]`,
};

describe('Full pipeline integration', () => {
  it('parses, fingerprints, and converts a simple service page', () => {
    const tokens = tokenize(FIXTURES.servicePageSimple);
    const ast = buildAST(tokens);
    const fp = fingerprint(ast);
    const result = convertToGutenberg(ast);

    expect(fp).toBeTruthy();
    expect(typeof fp).toBe('string');
    expect(fp.length).toBeGreaterThan(0);
    expect(result.blocks).toContain('<!-- wp:');
    expect(result.blocks).toContain('Замена оперативной памяти');
  });

  it('converts single-column content to unwrapped blocks', () => {
    const ast = buildAST(tokenize(FIXTURES.servicePageWithMessage));
    const result = convertToGutenberg(ast);

    // Single column should unwrap - no wp:columns
    expect(result.blocks).not.toContain('<!-- wp:columns');
    expect(result.blocks).toContain('<!-- wp:paragraph');
    expect(result.blocks).toContain('Ремонт компьютеров');
    // vc_message should become a paragraph
    expect(result.blocks).toContain('набор модулей');
  });

  it('converts three-column layout to wp:columns', () => {
    const ast = buildAST(tokenize(FIXTURES.twoColumnLayout));
    const result = convertToGutenberg(ast);

    expect(result.blocks).toContain('<!-- wp:columns');
    expect(result.blocks).toContain('<!-- wp:column');
    expect(result.blocks).toContain('Колонка 1');
    expect(result.blocks).toContain('Колонка 2');
    expect(result.blocks).toContain('Колонка 3');
  });

  it('flags accordion content for review', () => {
    const ast = buildAST(tokenize(FIXTURES.accordionContent));
    const result = convertToGutenberg(ast);

    expect(result.flags.length).toBeGreaterThan(0);
    expect(result.flags.some((f) => f.type === 'accordion')).toBe(true);
  });

  it('skips images matching thumbnail and flags non-matching', () => {
    const ast = buildAST(tokenize(FIXTURES.singleColumnWithImage));

    // When thumbnailId matches, image is silently skipped
    const resultMatch = convertToGutenberg(ast, { thumbnailId: 12345 });
    expect(resultMatch.blocks).not.toContain('wp:image');

    // When no thumbnailId, image is flagged for review
    const resultNoMatch = convertToGutenberg(ast);
    expect(resultNoMatch.flags.some((f) => f.type === 'image')).toBe(true);
  });

  it('flags empty posts after conversion', () => {
    const ast = buildAST(tokenize(FIXTURES.emptySpaceOnly));
    const result = convertToGutenberg(ast);

    expect(result.flags.some((f) => f.type === 'empty_post')).toBe(true);
  });

  it('generates identical fingerprints for same structure', () => {
    // Two pages with same VC structure but different content should get same fingerprint
    const content1 = '[vc_row][vc_column][vc_column_text]<h2>Page A</h2><p>Content A</p>[/vc_column_text][/vc_column][/vc_row]';
    const content2 = '[vc_row][vc_column][vc_column_text]<h2>Page B</h2><p>Content B</p>[/vc_column_text][/vc_column][/vc_row]';

    const fp1 = fingerprint(buildAST(tokenize(content1)));
    const fp2 = fingerprint(buildAST(tokenize(content2)));

    expect(fp1).toBe(fp2);
  });

  it('generates different fingerprints for different structures', () => {
    const fp1 = fingerprint(buildAST(tokenize(FIXTURES.servicePageSimple)));
    const fp2 = fingerprint(buildAST(tokenize(FIXTURES.twoColumnLayout)));

    expect(fp1).not.toBe(fp2);
  });

  it('generates human-readable fingerprint labels', () => {
    const ast = buildAST(tokenize(FIXTURES.twoColumnLayout));
    const readable = fingerprintReadable(ast);

    expect(typeof readable).toBe('string');
    expect(readable.length).toBeGreaterThan(0);
    // Readable should contain structural info (col, row, text, etc.)
    expect(readable).toContain('col');
    expect(readable).toContain('text');
  });

  it('handles complex nested content with columns', () => {
    const ast = buildAST(tokenize(FIXTURES.complexNestedContent));
    const result = convertToGutenberg(ast);

    // First row: text col + unresolved image col → columns stripped, content unwrapped
    expect(result.blocks).not.toContain('<!-- wp:columns');
    expect(result.blocks).toContain('Замена матрицы ноутбука');
    // Second row (single col) should be unwrapped
    expect(result.blocks).toContain('Стоимость');
  });

  it('produces valid Gutenberg block markup', () => {
    // Every opening comment should have a matching close
    for (const [name, content] of Object.entries(FIXTURES)) {
      const ast = buildAST(tokenize(content));
      const result = convertToGutenberg(ast);

      if (result.blocks.trim() === '') continue; // empty posts are OK

      // Check for balanced block comments
      const openMatches = result.blocks.match(/<!-- wp:(\w+)/g) || [];
      const closeMatches = result.blocks.match(/<!-- \/wp:(\w+)/g) || [];

      // Self-closing blocks (separator, image) don't need closing
      const selfClosingOpens = (result.blocks.match(/<!-- wp:(separator|image)\b[^>]*\/-->/g) || []).length;

      expect(
        closeMatches.length,
        `Fixture "${name}": mismatched block comments`,
      ).toBe(openMatches.length - selfClosingOpens);
    }
  });

  it('handles vc_row_inner as nested row', () => {
    const content = '[vc_row][vc_column][vc_row_inner][vc_column_inner width="1/2"][vc_column_text]<p>Inner left</p>[/vc_column_text][/vc_column_inner][vc_column_inner width="1/2"][vc_column_text]<p>Inner right</p>[/vc_column_text][/vc_column_inner][/vc_row_inner][/vc_column][/vc_row]';
    const ast = buildAST(tokenize(content));
    const result = convertToGutenberg(ast);

    // Inner row with 2 columns should produce wp:columns
    expect(result.blocks).toContain('<!-- wp:columns');
    expect(result.blocks).toContain('Inner left');
    expect(result.blocks).toContain('Inner right');
  });

  it('decodes base64 content in vc_raw_html', () => {
    // Base64 of "<p>Hello World</p>"
    const b64 = Buffer.from('<p>Hello World</p>').toString('base64');
    const content = `[vc_row][vc_column][vc_raw_html]${b64}[/vc_raw_html][/vc_column][/vc_row]`;
    const ast = buildAST(tokenize(content));
    const result = convertToGutenberg(ast);

    expect(result.blocks).toContain('Hello World');
  });

  it('decodes double-encoded (base64 + URL) content in vc_raw_html', () => {
    // URL-encode HTML first, then base64 — common VC pattern
    const html = '<h2>FAQ</h2><p>Answer text</p>';
    const urlEncoded = encodeURIComponent(html);
    const b64 = Buffer.from(urlEncoded).toString('base64');
    const content = `[vc_row][vc_column][vc_raw_html]${b64}[/vc_raw_html][/vc_column][/vc_row]`;
    const ast = buildAST(tokenize(content));
    const result = convertToGutenberg(ast);

    expect(result.blocks).toContain('FAQ');
    expect(result.blocks).toContain('Answer text');
    // Should NOT contain URL-encoded characters
    expect(result.blocks).not.toContain('%3C');
  });

  it('flags vc_basic_grid for removal', () => {
    const content = '[vc_row][vc_column][vc_basic_grid post_type="post" max_items="10"][/vc_column][/vc_row]';
    const ast = buildAST(tokenize(content));
    const result = convertToGutenberg(ast);

    expect(result.flags.some((f) => f.type === 'grid_item')).toBe(true);
  });

  it('gracefully handles conversion errors without throwing', () => {
    // Even with unusual content, the pipeline should not throw
    const oddContent = '[vc_row][vc_column][vc_column_text][/vc_column_text][/vc_column][/vc_row]';
    expect(() => {
      const ast = buildAST(tokenize(oddContent));
      convertToGutenberg(ast);
    }).not.toThrow();
  });

  it('full pipeline round-trip does not throw', () => {
    for (const content of Object.values(FIXTURES)) {
      expect(() => {
        const tokens = tokenize(content);
        const ast = buildAST(tokens);
        fingerprint(ast);
        fingerprintReadable(ast);
        convertToGutenberg(ast);
      }).not.toThrow();
    }
  });
});
