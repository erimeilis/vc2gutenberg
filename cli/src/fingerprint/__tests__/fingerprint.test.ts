import { describe, it, expect } from 'vitest';
import { fingerprint, shortTag } from '../fingerprint';
import { tokenize, buildAST } from '../../parser';

describe('shortTag', () => {
  it('strips vc_ prefix', () => {
    expect(shortTag('vc_row')).toBe('row');
    expect(shortTag('vc_column_text')).toBe('text');
    expect(shortTag('vc_single_image')).toBe('img');
    expect(shortTag('vc_empty_space')).toBe('space');
    expect(shortTag('vc_message')).toBe('msg');
  });

  it('strips vc_tta_ prefix', () => {
    expect(shortTag('vc_tta_accordion')).toBe('accordion');
    expect(shortTag('vc_tta_section')).toBe('section');
  });

  it('handles ultimate addons', () => {
    expect(shortTag('ultimate_icon_list')).toBe('ult_iconlist');
  });
});

describe('fingerprint', () => {
  it('produces identical fingerprints for same structure, different content', () => {
    const ast1 = buildAST(tokenize('[vc_row][vc_column width="1/2"][vc_column_text]Hello[/vc_column_text][/vc_column][vc_column width="1/2"][vc_single_image image="1"][/vc_column][/vc_row]'));
    const ast2 = buildAST(tokenize('[vc_row][vc_column width="1/2"][vc_column_text]Goodbye[/vc_column_text][/vc_column][vc_column width="1/2"][vc_single_image image="999"][/vc_column][/vc_row]'));

    expect(fingerprint(ast1)).toBe(fingerprint(ast2));
  });

  it('produces different fingerprints for different structures', () => {
    const ast1 = buildAST(tokenize('[vc_row][vc_column][vc_column_text]Text[/vc_column_text][/vc_column][/vc_row]'));
    const ast2 = buildAST(tokenize('[vc_row][vc_column width="1/2"][vc_column_text]Text[/vc_column_text][/vc_column][vc_column width="1/2"][vc_single_image image="1"][/vc_column][/vc_row]'));

    expect(fingerprint(ast1)).not.toBe(fingerprint(ast2));
  });

  it('includes column widths in fingerprint', () => {
    const ast1 = buildAST(tokenize('[vc_row][vc_column width="1/3"][vc_column_text]A[/vc_column_text][/vc_column][vc_column width="2/3"][vc_column_text]B[/vc_column_text][/vc_column][/vc_row]'));
    const ast2 = buildAST(tokenize('[vc_row][vc_column width="1/2"][vc_column_text]A[/vc_column_text][/vc_column][vc_column width="1/2"][vc_column_text]B[/vc_column_text][/vc_column][/vc_row]'));

    expect(fingerprint(ast1)).not.toBe(fingerprint(ast2));
  });

  it('handles multiple root rows', () => {
    const ast = buildAST(tokenize('[vc_row][vc_column][vc_column_text]A[/vc_column_text][/vc_column][/vc_row][vc_row][vc_column][vc_message]B[/vc_message][/vc_column][/vc_row]'));
    const fp = fingerprint(ast);
    expect(fp).toBeTruthy();
    expect(fp.length).toBe(16); // sha256 hex truncated to 16 chars
  });
});
