import * as sanitizeHtml from 'sanitize-html';

/**
 * CSS values allowed in inline styles: no external resources (`url(`),
 * no legacy script hooks (`expression(`) and no CSS escapes that could hide them.
 */
const SAFE_STYLE_VALUE = /^(?!.*(?:url|expression|image-set)\s*\()[^\\<>]*$/i;

/** Inline styles produced by the message editor (marks, alignment, indent, images, links). */
const ALLOWED_STYLE_PROPERTIES = [
  'background-color',
  'border-radius',
  'color',
  'display',
  'font-family',
  'font-size',
  'font-style',
  'font-weight',
  'height',
  'justify-content',
  'line-height',
  'list-style-type',
  'margin',
  'margin-bottom',
  'margin-left',
  'margin-right',
  'margin-top',
  'max-height',
  'max-width',
  'object-fit',
  'padding',
  'padding-bottom',
  'padding-left',
  'padding-right',
  'padding-top',
  'text-align',
  'text-decoration',
  'text-indent',
  'vertical-align',
  'width',
];

const MESSAGE_HTML_OPTIONS: sanitizeHtml.IOptions = {
  allowedTags: [
    'a',
    'b',
    'blockquote',
    'br',
    'code',
    'del',
    'div',
    'em',
    'figcaption',
    'figure',
    'h1',
    'h2',
    'h3',
    'h4',
    'h5',
    'h6',
    'hr',
    'i',
    'img',
    'input',
    'kbd',
    'li',
    'mark',
    'ol',
    'p',
    'pre',
    's',
    'span',
    'strike',
    'strong',
    'sub',
    'sup',
    'u',
    'ul',
  ],
  allowedAttributes: {
    '*': ['style', 'align'],
    a: ['href', 'target', 'rel', 'title'],
    img: ['src', 'alt', 'title', 'width', 'height'],
    input: ['type', 'checked', 'disabled'],
    ol: ['start', 'type'],
  },
  allowedStyles: {
    '*': Object.fromEntries(
      ALLOWED_STYLE_PROPERTIES.map((property) => [property, [SAFE_STYLE_VALUE]]),
    ),
  },
  allowedSchemes: ['http', 'https', 'mailto', 'tel'],
  allowedSchemesByTag: {
    // Embedded images are sent as MIME parts (cid:) or kept inline (data:).
    img: ['cid', 'http', 'https', 'data'],
  },
  allowProtocolRelative: false,
  transformTags: {
    // Task list checkboxes are only a visual marker in a mail.
    input: (tagName, attribs) => ({
      tagName,
      attribs: {
        type: 'checkbox',
        disabled: 'disabled',
        ...(attribs.checked !== undefined ? { checked: 'checked' } : {}),
      },
    }),
    a: (tagName, attribs) => ({
      tagName,
      attribs: { ...attribs, rel: 'noopener noreferrer' },
    }),
  },
  exclusiveFilter: (frame) =>
    frame.tag === 'img' && !(frame.attribs.src ?? '').trim(),
};

/**
 * Keeps only the formatting the message editor can produce.
 * The editor output is trusted by nobody: the API can be called directly.
 */
export const sanitizeMessageHtml = (html: string): string =>
  sanitizeHtml(html ?? '', MESSAGE_HTML_OPTIONS);
