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

  it('serializes columns with widths', () => {
    const col1 = serializeColumn('<!-- wp:paragraph -->\n<p>Left</p>\n<!-- /wp:paragraph -->', '50');
    const col2 = serializeColumn('<!-- wp:paragraph -->\n<p>Right</p>\n<!-- /wp:paragraph -->', '50');
    const result = serializeColumns([col1, col2]);
    expect(result).toContain('wp:columns');
    expect(result).toContain('wp:column');
    expect(result).toContain('"width":"50"');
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

  it('serializes a list', () => {
    const result = serializeList(['Item 1', 'Item 2'], { className: 'vc-legacy-nav-table' });
    expect(result).toContain('wp:list');
    expect(result).toContain('vc-legacy-nav-table');
  });

  it('serializes a button', () => {
    const result = serializeButton('Click me', 'https://example.com');
    expect(result).toContain('wp:button');
    expect(result).toContain('Click me');
  });
});
