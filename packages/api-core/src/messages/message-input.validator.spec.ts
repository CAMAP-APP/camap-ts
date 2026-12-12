import { BadRequestException } from '@nestjs/common';
import {
  ATTACHMENTS_MAX_SIZE,
  assertMessageSizeAllowed,
  getMaxRecipients,
  MESSAGE_MAX_SIZE,
  normalizeRecipients,
  normalizeSenderEmail,
  normalizeSenderName,
  normalizeSubject,
} from './message-input.validator';

const attachment = (content: string) => ({
  filename: 'file.txt',
  contentType: 'text/plain',
  content,
  encoding: 'base64',
});

describe('message input validation', () => {
  it('keeps the sender name on one line without address syntax', () => {
    expect(normalizeSenderName('  AMAP  du\tcoin ', 'Group')).toBe('AMAP du coin');
    expect(normalizeSenderName('A\r\nB <c@d.e>, "F"; G', 'Group')).toBe('A B c@d.e F G');
    expect(normalizeSenderName('<>', 'Group')).toBe('Group');
    expect(normalizeSenderName('x'.repeat(300), 'Group')).toHaveLength(100);
  });

  it('accepts only a single valid sender address', () => {
    expect(normalizeSenderEmail(' contact@amap.fr ')).toBe('contact@amap.fr');
    for (const email of ['', 'no-at', 'a@b', 'a@b.c\r\nBcc: x@y.z', 'a<b@c.d', 'a@b.c,d@e.f']) {
      expect(() => normalizeSenderEmail(email)).toThrow(BadRequestException);
    }
  });

  it('keeps the subject on one line', () => {
    expect(normalizeSubject(' Hello\r\nBcc: x@y.z ')).toBe('Hello  Bcc: x@y.z');
  });

  it('removes duplicate and malformed recipients', () => {
    expect(
      normalizeRecipients([
        { email: ' a@b.fr ', id: 1 },
        { email: 'A@B.FR', id: 2 },
        { email: 'invalid' },
        { email: 'c@d.fr' },
      ]),
    ).toEqual([{ email: 'a@b.fr', id: 1 }, { email: 'c@d.fr' }]);
  });

  it('allows two addresses per person plus free addresses', () => {
    expect(getMaxRecipients(10, 3)).toBe(76);
  });

  it('applies the size limits of the messaging form', () => {
    expect(() => assertMessageSizeAllowed('<p>a</p>', [attachment('aGVsbG8=')])).not.toThrow();
    expect(() =>
      assertMessageSizeAllowed('', [attachment('A'.repeat(ATTACHMENTS_MAX_SIZE))]),
    ).toThrow('Attachments are too big.');
    expect(() =>
      assertMessageSizeAllowed('x'.repeat(MESSAGE_MAX_SIZE), undefined),
    ).toThrow('Message is too big.');
  });

  it('rejects malformed attachments', () => {
    expect(() =>
      assertMessageSizeAllowed('', [{ ...attachment('aGVsbG8='), encoding: '7bit' }]),
    ).toThrow('Invalid attachment encoding.');
    expect(() => assertMessageSizeAllowed('', [attachment('<html>')])).toThrow(
      'Invalid attachment content.',
    );
    expect(() =>
      assertMessageSizeAllowed('', [{ ...attachment('aGVsbG8='), filename: 'a\r\nb' }]),
    ).toThrow('Invalid attachment.');
    expect(() =>
      assertMessageSizeAllowed('', [{ ...attachment('aGVsbG8='), cid: '"><x' }]),
    ).toThrow('Invalid attachment cid.');
  });
});
