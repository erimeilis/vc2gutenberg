import type { Token, VCNode } from './types';

export function buildAST(tokens: Token[]): VCNode[] {
  const roots: VCNode[] = [];
  const stack: VCNode[] = [];
  let i = 0;

  while (i < tokens.length) {
    const token = tokens[i];

    if (token.type === 'open') {
      const node: VCNode = {
        tag: token.tag!,
        attrs: token.attrs || {},
        children: [],
        content: '',
      };

      // Collect content tokens until we hit a nested shortcode or close
      const contentParts: string[] = [];
      let j = i + 1;
      while (j < tokens.length && tokens[j].type === 'content') {
        contentParts.push(tokens[j].content!);
        j++;
      }
      if (contentParts.length > 0) {
        node.content = contentParts.join('');
        i = j - 1; // will be incremented at end of loop
      }

      if (stack.length > 0) {
        stack[stack.length - 1].children.push(node);
      } else {
        roots.push(node);
      }
      stack.push(node);
    } else if (token.type === 'close') {
      // Pop the stack - content was already collected during 'open'
      if (stack.length > 0 && stack[stack.length - 1].tag === token.tag) {
        stack.pop();
      }
    } else if (token.type === 'self-closing') {
      const node: VCNode = {
        tag: token.tag!,
        attrs: token.attrs || {},
        children: [],
        content: '',
      };
      if (stack.length > 0) {
        stack[stack.length - 1].children.push(node);
      } else {
        roots.push(node);
      }
    } else if (token.type === 'content') {
      if (stack.length > 0) {
        const current = stack[stack.length - 1];
        current.content += token.content!;
      } else {
        // Root-level content — preserve as synthetic text node
        roots.push({
          tag: '_text',
          attrs: {},
          children: [],
          content: token.content!,
        });
      }
    }

    i++;
  }

  return roots;
}
