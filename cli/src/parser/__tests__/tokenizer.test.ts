import { describe, it, expect } from 'vitest';
import { tokenize } from '../tokenizer';

describe('tokenizer', () => {
  it('tokenizes a simple self-closing shortcode', () => {
    const tokens = tokenize('[vc_empty_space height="20px"]');
    expect(tokens).toHaveLength(1);
    expect(tokens[0].type).toBe('self-closing');
    expect(tokens[0].tag).toBe('vc_empty_space');
    expect(tokens[0].attrs?.height).toBe('20px');
  });

  it('tokenizes open and close tags with content', () => {
    const tokens = tokenize('[vc_column_text]Hello world[/vc_column_text]');
    expect(tokens).toHaveLength(3);
    expect(tokens[0].type).toBe('open');
    expect(tokens[0].tag).toBe('vc_column_text');
    expect(tokens[1].type).toBe('content');
    expect(tokens[1].content).toBe('Hello world');
    expect(tokens[2].type).toBe('close');
    expect(tokens[2].tag).toBe('vc_column_text');
  });

  it('tokenizes multiple attributes', () => {
    const tokens = tokenize('[vc_column width="1/2" offset="vc_col-md-6"]');
    expect(tokens[0].attrs?.width).toBe('1/2');
    expect(tokens[0].attrs?.offset).toBe('vc_col-md-6');
  });

  it('handles nested shortcodes', () => {
    const input = '[vc_row][vc_column][vc_column_text]Text[/vc_column_text][/vc_column][/vc_row]';
    const tokens = tokenize(input);
    expect(tokens.length).toBeGreaterThan(5);
    expect(tokens[0].tag).toBe('vc_row');
    expect(tokens[0].type).toBe('open');
  });

  it('handles HTML content between shortcodes', () => {
    const input = '[vc_column_text]<h2>Title</h2><p>Text</p>[/vc_column_text]';
    const tokens = tokenize(input);
    const content = tokens.find((t) => t.type === 'content');
    expect(content?.content).toBe('<h2>Title</h2><p>Text</p>');
  });

  it('handles attributes without quotes', () => {
    const tokens = tokenize('[vc_row el_class=my-class]');
    expect(tokens[0].attrs?.el_class).toBe('my-class');
  });

  it('distinguishes self-closing from container shortcodes', () => {
    const input = '[vc_row][vc_column][vc_empty_space height="20px"][vc_column_text]Hi[/vc_column_text][/vc_column][/vc_row]';
    const tokens = tokenize(input);
    const emptySpace = tokens.find((t) => t.tag === 'vc_empty_space');
    expect(emptySpace?.type).toBe('self-closing');
  });

  it('handles real-world CompMaster content', () => {
    const input = `[vc_row][vc_column width="1/2"][vc_empty_space height="20px"][vc_column_text]
<h2>Замена оперативной памяти</h2>
<p>Текст описания услуги.</p>
[/vc_column_text][vc_message]Оперативная память – это набор модулей.[/vc_message][/vc_column][vc_column width="1/2"][vc_empty_space height="20px"][vc_single_image image="39700" img_size="full" alignment="center"][/vc_column][/vc_row]`;
    const tokens = tokenize(input);
    expect(tokens.length).toBeGreaterThan(10);
  });
});
