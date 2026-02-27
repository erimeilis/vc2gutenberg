import { describe, it, expect } from 'vitest';
import { serializeParagraph, serializeHeading, serializeColumns, serializeColumn, serializeImage, serializeSeparator, serializeList, serializeButton } from '../gutenberg-serializer';

describe('gutenberg-serializer', () => {
  it('serializes a paragraph', () => {
    const result = serializeParagraph('Hello world');
    expect(result).toBe('<!-- wp:paragraph -->\n<p>Hello world</p>\n<!-- /wp:paragraph -->');
  });

  it('serializes a paragraph with CSS class', () => {
    const result = serializeParagraph('Alert text', { className: 'vc-legacy-message vc-legacy-message--info' });
    expect(result).toContain('"className":"vc-legacy-message vc-legacy-message--info"');
    expect(result).toContain('class="vc-legacy-message vc-legacy-message--info"');
  });

  it('serializes a heading', () => {
    const result = serializeHeading('Title', 2);
    expect(result).toBe('<!-- wp:heading {"level":2} -->\n<h2 class="wp-block-heading">Title</h2>\n<!-- /wp:heading -->');
  });

  it('serializes columns with widths (% unit)', () => {
    const col1 = serializeColumn('<!-- wp:paragraph -->\n<p>Left</p>\n<!-- /wp:paragraph -->', '50');
    const col2 = serializeColumn('<!-- wp:paragraph -->\n<p>Right</p>\n<!-- /wp:paragraph -->', '50');
    const result = serializeColumns([col1, col2]);
    expect(result).toContain('wp:columns');
    expect(result).toContain('wp:column');
    expect(result).toContain('"width":"50%"');
    expect(result).toContain('flex-basis:50%');
  });

  it('serializes an image', () => {
    const result = serializeImage({ id: 123, url: 'https://example.com/img.jpg', alt: 'Test' });
    expect(result).toContain('wp:image');
    expect(result).toContain('"id":123');
  });

  it('serializes a separator', () => {
    const result = serializeSeparator();
    expect(result).toContain('wp:separator');
  });

  it('serializes a list with wp:list-item inner blocks', () => {
    const result = serializeList(['Item 1', 'Item 2'], { className: 'vc-legacy-nav-table' });
    expect(result).toContain('wp:list');
    expect(result).toContain('wp:list-item');
    expect(result).toContain('<li>Item 1</li>');
    expect(result).toContain('vc-legacy-nav-table');
  });

  it('serializes image with missing URL as placeholder paragraph', () => {
    const result = serializeImage({ id: 42, url: '' });
    expect(result).toContain('wp:paragraph');
    expect(result).toContain('Image ID 42');
    expect(result).not.toContain('wp:image');
  });

  it('serializes a button', () => {
    const result = serializeButton('Click me', 'https://example.com');
    expect(result).toContain('wp:button');
    expect(result).toContain('Click me');
  });

  it('normalizes b/i tags to strong/em in paragraphs', () => {
    const result = serializeParagraph('<b>Bold</b> and <i>italic</i>');
    expect(result).toContain('<strong>Bold</strong>');
    expect(result).toContain('<em>italic</em>');
    expect(result).not.toContain('<b>');
    expect(result).not.toContain('<i>');
  });

  it('strips span wrappers with style/class from paragraphs', () => {
    const result = serializeParagraph('<span style="color:red">Red</span> text');
    expect(result).toContain('Red');
    expect(result).toContain('text');
    expect(result).not.toContain('<span');
  });

  it('strips Google Translate span wrappers with lang attribute', () => {
    const result = serializeParagraph(
      'неполадки <span class="VIiyi" lang="uk"><span class="JLqJ4b ChMk0b" data-language-for-alternatives="uk" data-language-to-translate-into="ru" data-phrase-index="0">в</span> <span class="JLqJ4b ChMk0b" data-language-for-alternatives="uk" data-language-to-translate-into="ru" data-phrase-index="1">операційній системі</span></span>.',
    );
    expect(result).toContain('неполадки');
    expect(result).toContain('в');
    expect(result).toContain('операційній системі');
    expect(result).not.toContain('<span');
    expect(result).not.toContain('</span');
  });

  it('strips font tags from paragraphs', () => {
    const result = serializeParagraph('<font size="3">Old text</font>');
    expect(result).toContain('Old text');
    expect(result).not.toContain('<font');
  });

  it('collapses multiple spaces from nbsp removal', () => {
    const result = serializeParagraph('Word&nbsp;&nbsp;&nbsp;spaced');
    expect(result).toContain('Word spaced');
    expect(result).not.toContain('&nbsp;');
  });

  it('strips data-redactor-tag attributes from strong/em tags', () => {
    const result = serializeParagraph('<strong data-redactor-tag="strong">Bold</strong> and <em data-redactor-tag="em">italic</em>');
    expect(result).toContain('<strong>Bold</strong>');
    expect(result).toContain('<em>italic</em>');
    expect(result).not.toContain('data-redactor');
  });

  it('normalizes inline HTML inside list items', () => {
    const result = serializeList([
      '<strong data-redactor-tag="strong">Item 1</strong>',
      'Item <em class="legacy">2</em>',
    ]);
    expect(result).toContain('<strong>Item 1</strong>');
    expect(result).toContain('<em>2</em>');
    expect(result).not.toContain('data-redactor');
    expect(result).not.toContain('class="legacy"');
  });
});
