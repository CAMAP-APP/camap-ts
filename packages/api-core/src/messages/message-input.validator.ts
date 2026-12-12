import { BadRequestException } from '@nestjs/common';
import { AttachmentFileInput } from './dto/attachment-file.input';
import { MailUserInput } from './dto/mail-user.input';

/** Same limits as the messaging form (front-core MessagingService). */
export const MESSAGE_MAX_SIZE = 24 * 1024 * 1024;
export const ATTACHMENTS_MAX_SIZE = 15 * 1000 * 1000;

/** Room for free addresses typed by hand, on top of the group's own people. */
export const FREE_RECIPIENTS_MARGIN = 50;

const SENDER_NAME_MAX_LENGTH = 100;
const EMAIL_MAX_LENGTH = 254;
const EMAIL_PATTERN = /^[^\s@<>",;]+@[^\s@<>",;]+\.[^\s@<>",;]+$/;
const CONTROL_CHARACTERS = /[\u0000-\u001f\u007f]/g;
// Characters that would change the meaning of a "Name <address>" header.
const ADDRESS_HEADER_CHARACTERS = /[<>",;]/g;
const BASE64_PATTERN = /^[A-Za-z0-9+/\r\n]*={0,2}[\r\n]*$/;
const CID_PATTERN = /^[^\s"<>\\]{1,255}$/;

const byteLength = (value: string): number => Buffer.byteLength(value, 'utf8');

export const isValidEmailAddress = (email: string): boolean => {
  const trimmed = (email ?? '').trim();
  return trimmed.length <= EMAIL_MAX_LENGTH && EMAIL_PATTERN.test(trimmed);
};

/** Single line, no header syntax, bounded length; falls back when empty. */
export const normalizeSenderName = (name: string, fallback: string): string => {
  const cleaned = (name ?? '')
    .replace(CONTROL_CHARACTERS, ' ')
    .replace(ADDRESS_HEADER_CHARACTERS, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, SENDER_NAME_MAX_LENGTH);
  return cleaned || fallback;
};

export const normalizeSenderEmail = (email: string): string => {
  const trimmed = (email ?? '').trim();
  if (!isValidEmailAddress(trimmed)) {
    throw new BadRequestException('Invalid sender email.');
  }
  return trimmed;
};

/** Mail subjects are header values: keep them on one line. */
export const normalizeSubject = (title: string): string =>
  (title ?? '').replace(CONTROL_CHARACTERS, ' ').trim();

/** Drops duplicates (case-insensitive) and malformed addresses. */
export const normalizeRecipients = (
  recipients: MailUserInput[],
): MailUserInput[] => {
  const seen = new Set<string>();
  const normalized: MailUserInput[] = [];
  for (const recipient of recipients ?? []) {
    const email = (recipient?.email ?? '').trim();
    if (!isValidEmailAddress(email)) continue;
    const key = email.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    normalized.push({ ...recipient, email });
  }
  return normalized;
};

/** Each person may have two addresses (email and email2). */
export const getMaxRecipients = (
  numberOfMembers: number,
  numberOfWaitingUsers: number,
): number => 2 * (numberOfMembers + numberOfWaitingUsers) + FREE_RECIPIENTS_MARGIN;

const assertValidAttachment = (attachment: AttachmentFileInput): void => {
  const headerValues = [attachment.filename, attachment.contentType];
  if (headerValues.some((value) => !value || /[\r\n]/.test(value))) {
    throw new BadRequestException('Invalid attachment.');
  }
  if (attachment.encoding !== 'base64') {
    throw new BadRequestException('Invalid attachment encoding.');
  }
  if (!BASE64_PATTERN.test(attachment.content ?? '')) {
    throw new BadRequestException('Invalid attachment content.');
  }
  if (attachment.cid && !CID_PATTERN.test(attachment.cid)) {
    throw new BadRequestException('Invalid attachment cid.');
  }
};

/** Mirrors the form checks: attachments size, then the whole message size. */
export const assertMessageSizeAllowed = (
  htmlBody: string,
  attachments: AttachmentFileInput[] | undefined | null,
): void => {
  (attachments ?? []).forEach(assertValidAttachment);

  const attachmentsSize = attachments?.length
    ? byteLength(JSON.stringify(attachments))
    : 0;
  if (attachmentsSize >= ATTACHMENTS_MAX_SIZE) {
    throw new BadRequestException('Attachments are too big.');
  }
  if (byteLength(htmlBody ?? '') + attachmentsSize >= MESSAGE_MAX_SIZE) {
    throw new BadRequestException('Message is too big.');
  }
};
