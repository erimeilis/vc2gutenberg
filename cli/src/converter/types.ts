export interface ConversionResult {
  blocks: string;          // Full Gutenberg markup
  flags: ConversionFlag[]; // Elements needing user decision
}

export interface ConversionFlag {
  type: 'image' | 'accordion' | 'nav_table' | 'message' | 'empty_post' | 'grid_item' | 'conversion_error';
  description: string;
  data?: Record<string, unknown>;
}

export interface ConversionOptions {
  thumbnailId?: number;
  /** Map of WordPress attachment ID → full URL for image resolution */
  attachmentUrls?: Map<number, string>;
  /** Map of WordPress post ID → { title, url } for vc_basic_grid link resolution */
  postLinks?: Map<number, { title: string; url: string }>;
}
