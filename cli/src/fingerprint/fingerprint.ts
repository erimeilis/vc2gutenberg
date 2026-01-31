import type { VCNode } from '../parser/types';
import { createHash } from 'node:crypto';

const TAG_MAP: Record<string, string> = {
  vc_row: 'row',
  vc_row_inner: 'row_in',
  vc_column: 'col',
  vc_column_inner: 'col_in',
  vc_section: 'sect',
  vc_column_text: 'text',
  vc_single_image: 'img',
  vc_custom_heading: 'heading',
  vc_raw_html: 'raw',
  vc_raw_js: 'rawjs',
  vc_video: 'video',
  vc_message: 'msg',
  vc_btn: 'btn',
  vc_icon: 'icon',
  vc_toggle: 'toggle',
  vc_tta_accordion: 'accordion',
  vc_tta_tabs: 'tabs',
  vc_tta_tour: 'tour',
  vc_tta_section: 'section',
  vc_accordion: 'accordion',
  vc_accordion_tab: 'section',
  vc_tabs: 'tabs',
  vc_tab: 'section',
  vc_empty_space: 'space',
  vc_separator: 'sep',
  vc_text_separator: 'textsep',
  vc_progress_bar: 'progress',
  vc_basic_grid: 'grid',
  vc_masonry_grid: 'mgrid',
  ultimate_icon_list: 'ult_iconlist',
  ultimate_icon_list_item: 'ult_iconitem',
  ultimate_carousel: 'ult_carousel',
  dt_portfolio: 'dt_portfolio',
  dt_testimonials: 'dt_testimonials',
  dt_list: 'dt_list',
  dt_list_item: 'dt_listitem',
};

export function shortTag(tag: string): string {
  return TAG_MAP[tag] ?? tag.replace(/^(vc_|dt_|ultimate_)/, '');
}

function fingerprintNode(node: VCNode): string {
  const tag = shortTag(node.tag);
  const width = node.attrs.width || 'full';
  const childPrints = node.children.map(fingerprintNode).join('|');

  const base = tag === 'col' || tag === 'col_in' ? `${tag}:${width}` : tag;
  return childPrints ? `${base}>${childPrints}` : base;
}

export function fingerprint(ast: VCNode[]): string {
  const structural = ast.map(fingerprintNode).join('||');
  // Return a short hash for storage/comparison
  return createHash('sha256').update(structural).digest('hex').slice(0, 16);
}

export function fingerprintReadable(ast: VCNode[]): string {
  return ast.map(fingerprintNode).join('||');
}
