import { DRAFT_GMAIL_ACCOUNT } from './firebase';

export const GMAIL_DRAFTS_URL = `https://mail.google.com/mail/?authuser=${encodeURIComponent(DRAFT_GMAIL_ACCOUNT)}#drafts`;

export class GmailApiError extends Error {
  status: number;
  isAuthExpired: boolean;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'GmailApiError';
    this.status = status;
    this.isAuthExpired = status === 401;
  }
}

export function applyTemplateVariables(text: string, leadName: string): string {
  if (!text) return text;
  const trimmedName = leadName.trim();
  return text.replace(/\{\{name\}\}/gi, trimmedName);
}

export function buildGmailComposeUrl({
  to,
  subject,
  body,
}: {
  to: string;
  subject: string;
  body: string;
}): string {
  const params = new URLSearchParams({
    authuser: DRAFT_GMAIL_ACCOUNT,
    view: 'cm',
    fs: '1',
    to: to.trim(),
    su: subject.replace(/[\r\n]+/g, ' ').trim(),
    body: body.replace(/\r\n/g, '\n').replace(/\r/g, '\n'),
  });
  return `https://mail.google.com/mail/?${params.toString()}`;
}

function utf8ToBase64(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function utf8ToBase64Url(str: string): string {
  return utf8ToBase64(str)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function encodeRfc2047Subject(subject: string): string {
  const singleLine = subject.replace(/[\r\n]+/g, ' ').trim();
  return `=?UTF-8?B?${utf8ToBase64(singleLine)}?=`;
}

export interface CreateGmailDraftParams {
  to: string;
  subject: string;
  body: string;
  accessToken: string;
}

export async function createGmailDraft({
  to,
  subject,
  body,
  accessToken,
}: CreateGmailDraftParams): Promise<string> {
  if (!accessToken) {
    throw new GmailApiError('Session expired, please sign in again', 401);
  }

  const cleanTo = to.replace(/[\r\n]+/g, '').trim();
  const encodedSubject = encodeRfc2047Subject(subject);
  const normalizedBody = body
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/\n/g, '\r\n');

  const rfc2822Message = [
    `To: ${cleanTo}`,
    `Subject: ${encodedSubject}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: 7bit',
    '',
    normalizedBody,
  ].join('\r\n');

  const raw = utf8ToBase64Url(rfc2822Message);

  const response = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/drafts', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      message: {
        raw,
      },
    }),
  });

  if (response.status === 401) {
    throw new GmailApiError('Session expired, please sign in again', 401);
  }

  if (!response.ok) {
    let reason = `Gmail API error (${response.status})`;
    try {
      const errData = await response.json();
      if (errData?.error?.message) {
        reason = errData.error.message;
      }
    } catch {
      // Fallback to HTTP status message
    }
    throw new GmailApiError(reason, response.status);
  }

  const data = (await response.json()) as { id?: string };
  if (!data?.id) {
    throw new GmailApiError('Gmail API did not return a draft ID.', response.status);
  }

  return data.id;
}
