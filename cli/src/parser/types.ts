export interface VCNode {
  tag: string;
  attrs: Record<string, string>;
  children: VCNode[];
  content: string;
}

export interface Token {
  type: 'open' | 'close' | 'self-closing' | 'content';
  tag?: string;
  attrs?: Record<string, string>;
  content?: string;
  position: number;
}
