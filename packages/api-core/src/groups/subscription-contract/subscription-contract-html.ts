import { Parser } from 'htmlparser2';
import { Content, Decoration } from 'pdfmake/interfaces';

/**
 * Minimal HTML -> pdfmake conversion for the rich text descriptions typed in CAMAP
 * (TinyMCE): paragraphs, line breaks, bold/italic/underline/strike, colors, links,
 * headings, lists, alignment and left indentation. Anything else is rendered as text.
 */

interface HtmlElement {
  tag: string;
  attribs: Record<string, string>;
  children: HtmlNode[];
}
type HtmlNode = HtmlElement | string;

interface InlineStyle {
  bold?: boolean;
  italics?: boolean;
  decoration?: Decoration;
  color?: string;
  link?: string;
}

interface InlineRun extends InlineStyle {
  text: string;
}

interface BlockStyle {
  alignment?: 'left' | 'center' | 'right' | 'justify';
  marginLeft: number;
  fontSize?: number;
  bold?: boolean;
}

const VOID_TAGS = new Set(['br', 'hr', 'img', 'input', 'meta', 'link', 'col', 'area', 'base', 'wbr', 'source']);
const IGNORED_TAGS = new Set(['script', 'style', 'head', 'title', 'iframe', 'object', 'noscript']);
const BLOCK_TAGS = new Set([
  'p', 'div', 'section', 'article', 'header', 'footer', 'blockquote', 'pre', 'address',
  'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'ul', 'ol', 'li', 'table', 'tbody', 'thead', 'tfoot', 'tr', 'hr',
  'dl', 'dt', 'dd', 'figure', 'figcaption',
]);
const HEADING_SIZES: Record<string, number> = { h1: 11, h2: 10.5, h3: 10, h4: 9.5, h5: 9, h6: 9 };
const LIST_INDENT = 10;
const BLOCKQUOTE_INDENT = 12;
const MAX_INDENT = 120;
const PARAGRAPH_SPACING = 2;

export const looksLikeHtml = (value: string): boolean => /<\/?[a-z][^>]*>|&[a-z#0-9]+;/i.test(value);

const parseHtml = (html: string): HtmlElement => {
  const root: HtmlElement = { tag: '#root', attribs: {}, children: [] };
  const stack: HtmlElement[] = [root];
  const current = () => stack[stack.length - 1];
  const parser = new Parser(
    {
      onopentag(name, attribs) {
        const element: HtmlElement = { tag: name, attribs, children: [] };
        current().children.push(element);
        if (!VOID_TAGS.has(name)) stack.push(element);
      },
      ontext(text) {
        current().children.push(text);
      },
      onclosetag(name) {
        if (VOID_TAGS.has(name)) return;
        // tolerate unbalanced markup: close up to the matching open tag, if any
        for (let i = stack.length - 1; i > 0; i--) {
          if (stack[i].tag === name) {
            stack.length = i;
            return;
          }
        }
      },
    },
    { decodeEntities: true, lowerCaseTags: true, lowerCaseAttributeNames: true },
  );
  parser.write(html);
  parser.end();
  return root;
};

const parseStyleAttribute = (style: string | undefined): Record<string, string> => {
  const result: Record<string, string> = {};
  (style || '').split(';').forEach((declaration) => {
    const index = declaration.indexOf(':');
    if (index < 0) return;
    const property = declaration.slice(0, index).trim().toLowerCase();
    const value = declaration.slice(index + 1).trim().toLowerCase();
    if (property && value) result[property] = value;
  });
  return result;
};

/** pdfkit only understands #rrggbb and color names */
export const normalizeColor = (value: string | undefined): string | undefined => {
  if (!value) return undefined;
  const color = value.replace(/!important/, '').trim();
  const shortHex = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(color);
  if (shortHex) return `#${shortHex[1]}${shortHex[1]}${shortHex[2]}${shortHex[2]}${shortHex[3]}${shortHex[3]}`;
  if (/^#[0-9a-f]{6}$/i.test(color)) return color;
  const rgb = /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})/i.exec(color);
  if (rgb) {
    return `#${rgb
      .slice(1, 4)
      .map((c) => Math.min(255, Number(c)).toString(16).padStart(2, '0'))
      .join('')}`;
  }
  if (/^[a-z]+$/i.test(color) && !['inherit', 'initial', 'unset', 'currentcolor', 'transparent'].includes(color)) {
    return color;
  }
  return undefined;
};

/** CSS length (px, pt, em) -> pdf points */
const parseLength = (value: string | undefined): number => {
  const match = /^(-?\d+(?:\.\d+)?)(px|pt|em|rem)?$/.exec((value || '').trim());
  if (!match) return 0;
  const amount = Number(match[1]);
  switch (match[2]) {
    case 'pt':
      return amount;
    case 'em':
    case 'rem':
      return amount * 9;
    default:
      return amount * 0.75;
  }
};

const inlineStyleOf = (element: HtmlElement, parent: InlineStyle): InlineStyle => {
  const style: InlineStyle = { ...parent };
  const css = parseStyleAttribute(element.attribs.style);
  switch (element.tag) {
    case 'strong':
    case 'b':
    case 'th':
    case 'dt':
      style.bold = true;
      break;
    case 'em':
    case 'i':
    case 'cite':
      style.italics = true;
      break;
    case 'u':
    case 'ins':
      style.decoration = 'underline';
      break;
    case 's':
    case 'strike':
    case 'del':
      style.decoration = 'lineThrough';
      break;
    case 'a':
      if (element.attribs.href && /^(https?:|mailto:|tel:)/i.test(element.attribs.href.trim())) {
        style.link = element.attribs.href.trim();
        style.decoration = 'underline';
      }
      break;
  }
  if (css['font-weight']) style.bold = css['font-weight'] === 'bold' || Number(css['font-weight']) >= 600;
  if (css['font-style']) style.italics = css['font-style'] === 'italic' || css['font-style'] === 'oblique';
  if (css['text-decoration'] || css['text-decoration-line']) {
    const decoration = css['text-decoration'] || css['text-decoration-line'];
    if (decoration.includes('underline')) style.decoration = 'underline';
    else if (decoration.includes('line-through')) style.decoration = 'lineThrough';
  }
  const color = normalizeColor(css.color);
  if (color) style.color = color;
  return style;
};

const blockStyleOf = (element: HtmlElement, parent: BlockStyle): BlockStyle => {
  const css = parseStyleAttribute(element.attribs.style);
  const style: BlockStyle = { ...parent };
  const align = css['text-align'] || element.attribs.align;
  if (align === 'left' || align === 'center' || align === 'right' || align === 'justify') style.alignment = align;
  const indent = parseLength(css['margin-left']) + parseLength(css['padding-left']);
  style.marginLeft = Math.min(MAX_INDENT, Math.max(0, parent.marginLeft + indent));
  if (element.tag === 'blockquote') style.marginLeft = Math.min(MAX_INDENT, style.marginLeft + BLOCKQUOTE_INDENT);
  if (HEADING_SIZES[element.tag]) {
    style.fontSize = HEADING_SIZES[element.tag];
    style.bold = true;
  }
  return style;
};

const sameStyle = (a: InlineStyle, b: InlineStyle): boolean =>
  !!a.bold === !!b.bold &&
  !!a.italics === !!b.italics &&
  a.decoration === b.decoration &&
  a.color === b.color &&
  a.link === b.link;

class PdfContentBuilder {
  readonly blocks: Content[] = [];

  private runs: InlineRun[] = [];

  private runsStyle: BlockStyle = { marginLeft: 0 };

  private appendText(text: string, style: InlineStyle) {
    // collapse HTML whitespace but keep the no-break spaces typed in the editor
    let value = text.replace(/[ \t\n\r\f]+/g, ' ');
    const previous = this.runs[this.runs.length - 1];
    if (value.startsWith(' ') && (!previous || /[ \n]$/.test(previous.text))) value = value.slice(1);
    if (!value) return;
    const run: InlineRun = { text: value, ...this.cleanStyle(style) };
    if (previous && previous.text !== '\n' && sameStyle(previous, run)) {
      previous.text += value;
      return;
    }
    this.runs.push(run);
  }

  private lineBreak(style: InlineStyle) {
    this.runs.push({ text: '\n', ...style });
  }

  /** Close the current paragraph */
  flush() {
    const runs = this.runs;
    this.runs = [];
    while (runs.length && !runs[runs.length - 1].text.trim().replace(/ /g, '')) {
      // drop trailing spaces / line breaks
      const last = runs[runs.length - 1];
      const trimmed = last.text.replace(/[\s ]+$/, '');
      if (trimmed) {
        last.text = trimmed;
        break;
      }
      runs.pop();
    }
    if (runs.length) runs[runs.length - 1].text = runs[runs.length - 1].text.replace(/ +$/, '');
    if (!runs.some((run) => run.text.replace(/[\s ]/g, ''))) return;

    const { alignment, marginLeft, fontSize, bold } = this.runsStyle;
    const paragraph: Content = {
      text: runs.map(({ text, ...style }) => ({ text, ...this.cleanStyle(style) })),
      margin: [marginLeft, 0, 0, PARAGRAPH_SPACING],
    };
    if (alignment) paragraph.alignment = alignment;
    if (fontSize) paragraph.fontSize = fontSize;
    if (bold) paragraph.bold = bold;
    this.blocks.push(paragraph);
  }

  private cleanStyle(style: InlineStyle): InlineStyle {
    const cleaned: InlineStyle = {};
    if (style.bold) cleaned.bold = true;
    if (style.italics) cleaned.italics = true;
    if (style.decoration) cleaned.decoration = style.decoration;
    if (style.color) cleaned.color = style.color;
    if (style.link) cleaned.link = style.link;
    return cleaned;
  }

  private startBlock(style: BlockStyle) {
    this.flush();
    this.runsStyle = style;
  }

  walk(node: HtmlNode, inline: InlineStyle, block: BlockStyle, listContext?: { ordered: boolean; index: number }) {
    if (typeof node === 'string') {
      this.appendText(node, inline);
      return;
    }
    if (IGNORED_TAGS.has(node.tag)) return;
    if (node.tag === 'br') {
      this.lineBreak(inline);
      return;
    }
    if (node.tag === 'hr') {
      this.flush();
      this.blocks.push({
        canvas: [{ type: 'line', x1: 0, y1: 0, x2: 200, y2: 0, lineWidth: 0.5, lineColor: '#b9b9b9' }],
        margin: [block.marginLeft, 2, 0, 4],
      });
      return;
    }

    const childInline = inlineStyleOf(node, inline);
    if (!BLOCK_TAGS.has(node.tag)) {
      node.children.forEach((child) => this.walk(child, childInline, block, listContext));
      return;
    }

    const childBlock = blockStyleOf(node, block);
    if (node.tag === 'ul' || node.tag === 'ol') {
      const context = { ordered: node.tag === 'ol', index: Number(node.attribs.start) || 1 };
      const listBlock = { ...childBlock, marginLeft: Math.min(MAX_INDENT, childBlock.marginLeft + LIST_INDENT) };
      this.flush();
      node.children.forEach((child) => this.walk(child, childInline, listBlock, context));
      this.startBlock(block);
      return;
    }

    this.startBlock(childBlock);
    if (node.tag === 'li') {
      const bullet = listContext?.ordered ? `${listContext.index++}. ` : '• ';
      this.runs.push({ text: bullet, ...this.cleanStyle(childInline) });
    } else if (node.tag === 'tr') {
      // flatten table rows: cells separated by a dash
      node.children.forEach((cell, index) => {
        if (index > 0 && typeof cell !== 'string') this.appendText(' – ', childInline);
        this.walk(cell, childInline, childBlock, listContext);
      });
      this.startBlock(block);
      return;
    }
    node.children.forEach((child) => {
      this.walk(child, childInline, childBlock, listContext);
      // a nested block resets the paragraph style: restore it for the following inline content
      if (typeof child !== 'string' && BLOCK_TAGS.has(child.tag)) this.runsStyle = childBlock;
    });
    this.startBlock(block);
  }
}

/**
 * Converts a rich text description into pdfmake paragraphs.
 * Plain text (no tag, no entity) is kept as is, line breaks included.
 */
export const htmlToPdfContent = (html: string | null | undefined): Content[] => {
  if (!html || !html.trim()) return [];
  if (!looksLikeHtml(html)) return [{ text: html.trim() }];

  const builder = new PdfContentBuilder();
  const root = parseHtml(html);
  root.children.forEach((child) => builder.walk(child, {}, { marginLeft: 0 }));
  builder.flush();
  return builder.blocks;
};
