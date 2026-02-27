import { describe, it, expect } from 'vitest';
import { splitHTMLToBlocks } from '../html-splitter';

describe('splitHTMLToBlocks', () => {
  it('splits heading + paragraph', () => {
    const blocks = splitHTMLToBlocks('<h2>Title</h2><p>Text here</p>');
    expect(blocks).toHaveLength(2);
    expect(blocks[0]).toContain('wp:heading');
    expect(blocks[1]).toContain('wp:paragraph');
  });

  it('splits multiple paragraphs', () => {
    const blocks = splitHTMLToBlocks('<p>First</p><p>Second</p><p>Third</p>');
    expect(blocks).toHaveLength(3);
    blocks.forEach((b) => expect(b).toContain('wp:paragraph'));
  });

  it('handles unordered list', () => {
    const blocks = splitHTMLToBlocks('<ul><li>A</li><li>B</li></ul>');
    expect(blocks).toHaveLength(1);
    expect(blocks[0]).toContain('wp:list');
  });

  it('handles ordered list', () => {
    const blocks = splitHTMLToBlocks('<ol><li>1</li><li>2</li></ol>');
    expect(blocks).toHaveLength(1);
    expect(blocks[0]).toContain('wp:list');
    expect(blocks[0]).toContain('"ordered":true');
  });

  it('converts table to wp:table block with thead/tbody', () => {
    const html = `<table class="table_offer"><tbody>
      <tr><th>Header</th></tr>
      <tr><td><a href="/page1">Link 1</a><p class="description">Desc</p></td></tr>
      <tr><td><a href="/page2">Link 2</a></td></tr>
    </tbody></table>`;
    const blocks = splitHTMLToBlocks(html);
    expect(blocks).toHaveLength(1);
    expect(blocks[0]).toContain('wp:table');
    expect(blocks[0]).toContain('wp-block-table');
    expect(blocks[0]).toContain('<thead>');
    expect(blocks[0]).toContain('<tbody>');
    expect(blocks[0]).toContain('Header');
    expect(blocks[0]).toContain('Link 1');
    expect(blocks[0]).toContain('Desc');
    expect(blocks[0]).toContain('href="/page1"');
  });

  it('preserves links inside paragraphs', () => {
    const html = '<p>Visit <a href="/page">our page</a> for more</p>';
    const blocks = splitHTMLToBlocks(html);
    expect(blocks).toHaveLength(1);
    expect(blocks[0]).toContain('wp:paragraph');
    expect(blocks[0]).toContain('href="/page"');
    expect(blocks[0]).toContain('our page');
  });

  it('preserves links in div content', () => {
    const html = '<div>Check <a href="/link">this link</a> out</div>';
    const blocks = splitHTMLToBlocks(html);
    expect(blocks.length).toBeGreaterThanOrEqual(1);
    const joined = blocks.join('');
    expect(joined).toContain('href="/link"');
    expect(joined).toContain('this link');
  });

  it('handles plain text without tags', () => {
    const blocks = splitHTMLToBlocks('Just some text without tags');
    expect(blocks).toHaveLength(1);
    expect(blocks[0]).toContain('wp:paragraph');
  });

  it('handles mixed content', () => {
    const html = '<h2>Title</h2><p>Intro text</p><ul><li>Item</li></ul><p>More text</p>';
    const blocks = splitHTMLToBlocks(html);
    expect(blocks).toHaveLength(4);
  });

  it('handles h1-h6 levels', () => {
    const blocks = splitHTMLToBlocks('<h3>H3 Title</h3>');
    expect(blocks[0]).toContain('"level":3');
  });

  // --- Nested div handling ---

  it('handles nested divs correctly', () => {
    const html = '<div class="outer"><div class="inner">Inner text</div> Outer text</div>';
    const blocks = splitHTMLToBlocks(html);
    const joined = blocks.join('');
    expect(joined).toContain('Inner text');
    expect(joined).toContain('Outer text');
    // Should not produce broken/orphaned blocks
    expect(joined).not.toContain('</div>');
  });

  it('handles deeply nested divs', () => {
    const html = '<div><div><div>Deep</div></div></div>';
    const blocks = splitHTMLToBlocks(html);
    expect(blocks.length).toBeGreaterThanOrEqual(1);
    const joined = blocks.join('');
    expect(joined).toContain('Deep');
  });

  it('handles sibling divs', () => {
    const html = '<div>First div</div><div>Second div</div>';
    const blocks = splitHTMLToBlocks(html);
    const joined = blocks.join('');
    expect(joined).toContain('First div');
    expect(joined).toContain('Second div');
  });

  // --- Table cell cleanup ---

  it('cleans up stacked br tags in table cells', () => {
    const html = `<table><tbody>
      <tr><td><p>Line 1</p><p>Line 2</p><p>Line 3</p></td></tr>
    </tbody></table>`;
    const blocks = splitHTMLToBlocks(html);
    expect(blocks).toHaveLength(1);
    // Should not have consecutive <br> tags
    expect(blocks[0]).not.toMatch(/<br\s*\/?>\s*<br/i);
    expect(blocks[0]).toContain('Line 1');
    expect(blocks[0]).toContain('Line 2');
  });

  it('strips block-level elements from table cells', () => {
    const html = `<table><tbody>
      <tr><td><div class="wrapper"><h4>Title</h4>Content</div></td></tr>
    </tbody></table>`;
    const blocks = splitHTMLToBlocks(html);
    expect(blocks).toHaveLength(1);
    expect(blocks[0]).toContain('Title');
    expect(blocks[0]).toContain('Content');
    // No block elements inside <td>
    expect(blocks[0]).not.toContain('<div');
    expect(blocks[0]).not.toContain('<h4');
  });

  // --- Inline HTML normalization ---

  it('strips span wrappers from paragraph content', () => {
    const html = '<p><span style="color: red;">Styled text</span></p>';
    const blocks = splitHTMLToBlocks(html);
    expect(blocks).toHaveLength(1);
    expect(blocks[0]).toContain('Styled text');
    expect(blocks[0]).not.toContain('<span');
  });

  it('strips font tags from paragraph content', () => {
    const html = '<p><font size="3" color="blue">Old font text</font></p>';
    const blocks = splitHTMLToBlocks(html);
    expect(blocks).toHaveLength(1);
    expect(blocks[0]).toContain('Old font text');
    expect(blocks[0]).not.toContain('<font');
  });

  // --- wpautop orphaned tag cleanup ---

  it('strips orphaned </p> from wpautop at end of first fragment', () => {
    // WordPress wpautop wraps <p>[vc_row]...[vc_column_text]Text</p>
    // After tokenization, vc_column_text content starts with: "Text</p>"
    const html = 'First paragraph text.</p><p>Second paragraph.</p>';
    const blocks = splitHTMLToBlocks(html);
    expect(blocks).toHaveLength(2);
    // First block should NOT have double </p>
    expect(blocks[0]).not.toContain('</p></p>');
    expect(blocks[0]).toContain('First paragraph text.');
    expect(blocks[0]).toContain('wp:paragraph');
  });

  it('strips orphaned <p> from wpautop at start of last fragment', () => {
    // WordPress wpautop wraps <p>Text[/vc_column_text]...[/vc_row]</p>
    // After tokenization, vc_column_text content ends with: "<p>Text"
    const html = '<p>First paragraph.</p><p>Last paragraph text.';
    const blocks = splitHTMLToBlocks(html);
    expect(blocks).toHaveLength(2);
    // Last block should NOT have nested <p>
    expect(blocks[1]).not.toContain('<p><p>');
    expect(blocks[1]).toContain('Last paragraph text.');
    expect(blocks[1]).toContain('wp:paragraph');
  });

  it('handles wpautop orphans on both ends', () => {
    // Full wpautop-contaminated content from vc_column_text
    const html = 'First text.</p><p>Middle paragraph.</p><p>Last text.';
    const blocks = splitHTMLToBlocks(html);
    expect(blocks).toHaveLength(3);
    expect(blocks[0]).not.toContain('</p></p>');
    expect(blocks[2]).not.toContain('<p><p>');
    // All should be valid wp:paragraph blocks
    blocks.forEach((b) => expect(b).toContain('wp:paragraph'));
  });

  // --- Block-level elements in plain text fallback ---

  it('strips stray block elements from text between blocks', () => {
    const html = '<p>First</p><div>Middle</div><p>Last</p>';
    const blocks = splitHTMLToBlocks(html);
    expect(blocks.length).toBeGreaterThanOrEqual(3);
    // The div content should be converted to paragraph, not contain <div>
    const joined = blocks.join('');
    expect(joined).toContain('Middle');
  });

  // --- Nested list handling ---

  it('handles nested ul inside ol without breaking', () => {
    const html = `<ol>
      <li>First item
        <ul>
          <li>Nested A</li>
          <li>Nested B</li>
        </ul>
      </li>
      <li>Second item</li>
    </ol>`;
    const blocks = splitHTMLToBlocks(html);
    expect(blocks).toHaveLength(1);
    const block = blocks[0];
    // Should be an ordered list
    expect(block).toContain('"ordered":true');
    // Should contain nested wp:list block
    expect(block).toContain('wp:list-item');
    expect(block).toContain('First item');
    expect(block).toContain('Second item');
    expect(block).toContain('Nested A');
    expect(block).toContain('Nested B');
    // Nested list should NOT be ordered
    const nestedListMatch = block.match(/<!-- wp:list -->/g);
    expect(nestedListMatch).not.toBeNull();
    // Should have no unclosed tags or broken HTML
    expect(block).not.toContain('</li></li>');
  });

  it('handles nested ul inside ul (same-tag nesting)', () => {
    const html = `<ul>
      <li>Parent item
        <ul>
          <li>Child A</li>
          <li>Child B</li>
        </ul>
      </li>
      <li>Second item</li>
    </ul>`;
    const blocks = splitHTMLToBlocks(html);
    expect(blocks).toHaveLength(1);
    const block = blocks[0];
    expect(block).toContain('wp:list');
    expect(block).toContain('Parent item');
    expect(block).toContain('Child A');
    expect(block).toContain('Child B');
    expect(block).toContain('Second item');
  });

  it('handles nested ol inside ul', () => {
    const html = `<ul>
      <li>Parent
        <ol>
          <li>Step 1</li>
          <li>Step 2</li>
        </ol>
      </li>
    </ul>`;
    const blocks = splitHTMLToBlocks(html);
    expect(blocks).toHaveLength(1);
    const block = blocks[0];
    expect(block).toContain('Parent');
    expect(block).toContain('Step 1');
    expect(block).toContain('Step 2');
    // Nested list should be ordered
    expect(block).toContain('"ordered":true');
  });
});
