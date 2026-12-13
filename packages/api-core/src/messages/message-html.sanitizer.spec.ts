import { sanitizeMessageHtml } from './message-html.sanitizer';

describe('sanitizeMessageHtml', () => {
  it('keeps the formatting produced by the message editor', () => {
    const html =
      '<div><p style="margin-bottom:11px;text-align:right">' +
      '<strong>b</strong><em>i</em><u>u</u><s>s</s>' +
      '<span style="color:rgb(255, 0, 0)">red</span></p>' +
      '<p style="margin-left:24px">indent<br /></p>' +
      '<ul><li>one</li></ul><ol><li>two</li></ol>' +
      '<h2>title</h2><blockquote>quote</blockquote></div>';

    expect(sanitizeMessageHtml(html)).toBe(html);
  });

  it('keeps links and embedded images', () => {
    const html =
      '<p><a href="https://example.com/a?b=c" target="_blank" ' +
      'rel="noopener noreferrer" style="color:#1976d2;text-decoration:underline">link</a></p>' +
      '<div style="display:flex;justify-content:center;width:100%">' +
      '<img src="cid:photo.jpg" alt="photo.jpg" style="max-width:500px;height:auto" /></div>' +
      '<img src="data:image/png;base64,aGVsbG8=" alt="" />' +
      '<p><a href="mailto:contact@example.com" rel="noopener noreferrer">mail</a></p>';

    expect(sanitizeMessageHtml(html)).toBe(html);
  });

  it('removes scripts, event handlers and dangerous urls', () => {
    const sanitized = sanitizeMessageHtml(
      '<p onclick="alert(1)">text</p><script>alert(1)</script>' +
        '<img src="x" onerror="alert(1)" />' +
        '<a href="javascript:alert(1)">js</a>' +
        '<a href="//evil.example.com">relative protocol</a>' +
        '<iframe src="https://evil.example.com"></iframe>' +
        '<form action="https://evil.example.com"><input type="password" name="p" /></form>' +
        '<style>body{display:none}</style>',
    );

    expect(sanitized).not.toMatch(
      /onclick|onerror|script|javascript:|evil|iframe|<form|password|<style/i,
    );
    expect(sanitized).toContain('<p>text</p>');
  });

  it('drops styles loading external resources', () => {
    const sanitized = sanitizeMessageHtml(
      '<p style="color:red;background-color:url(https://tracker.example.com/p.gif)">a</p>' +
        '<p style="width:expression(alert(1))">b</p>' +
        '<p style="position:fixed;top:0">c</p>' +
        '<p style="color:\\75 rl(x)">d</p>',
    );

    expect(sanitized).toBe('<p style="color:red">a</p><p>b</p><p>c</p><p>d</p>');
  });

  it('turns task list inputs into disabled checkboxes', () => {
    expect(
      sanitizeMessageHtml('<input type="text" checked value="x" name="n" />'),
    ).toBe('<input type="checkbox" disabled="disabled" checked="checked" />');
  });

  it('removes images without source', () => {
    expect(sanitizeMessageHtml('<p>a<img src="javascript:alert(1)" /></p>')).toBe(
      '<p>a</p>',
    );
  });

  it('accepts an empty body', () => {
    expect(sanitizeMessageHtml('')).toBe('');
    expect(sanitizeMessageHtml(undefined as unknown as string)).toBe('');
  });
});
