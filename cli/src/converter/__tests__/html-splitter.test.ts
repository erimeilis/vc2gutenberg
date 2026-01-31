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

  it('converts table_offer to list with marker class', () => {
    const html = `<table class="table_offer"><tbody>
      <tr><th>Header</th></tr>
      <tr><td><a href="/page1">Link 1</a><p class="description">Desc</p></td></tr>
      <tr><td><a href="/page2">Link 2</a></td></tr>
    </tbody></table>`;
    const blocks = splitHTMLToBlocks(html);
    expect(blocks).toHaveLength(1);
    expect(blocks[0]).toContain('vc-legacy-nav-table');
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
});
