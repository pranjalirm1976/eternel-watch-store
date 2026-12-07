import { env } from '../config/env';
import type { Mail } from '../lib/mailer';

// Names are typed by users, so they must be escaped before going into HTML.
const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function layout(
  to: string,
  subject: string,
  name: string,
  body: string,
  link: [string, string],
): Mail {
  const [label, url] = link;
  return {
    to,
    subject,
    text: `Hi ${name},\n\n${body}\n\n${label}: ${url}\n`,
    html: `<p>Hi ${escapeHtml(name)},</p><p>${escapeHtml(body)}</p><p><a href="${escapeHtml(url)}">${label}</a></p>`,
  };
}

export const pageUrl = (path: string, token?: string) =>
  `${env.APP_URL}${path}${token ? `?token=${encodeURIComponent(token)}` : ''}`;

export const verificationEmail = (to: string, name: string, token: string) =>
  layout(
    to,
    'Verify your email',
    name,
    'Confirm your email and choose your password to activate your account. The link works for 24 hours. If you did not sign up, ignore this email.',
    ['Verify email', pageUrl('/verify-email', token)],
  );

export const adminLoginCodeEmail = (to: string, name: string, code: string) =>
  layout(
    to,
    'Your admin login code',
    name,
    `Your login code is ${code}. It works once, for 10 minutes. If you are not logging in, someone knows your password: change it now.`,
    ['Change password', pageUrl('/forgot-password')],
  );

export const accountExistsEmail = (to: string, name: string) =>
  layout(
    to,
    'You already have an account',
    name,
    'Someone tried to sign up with your email. If it was you, just log in, or use "Forgot password".',
    ['Log in', pageUrl('/login')],
  );

export const passwordResetEmail = (to: string, name: string, token: string) =>
  layout(
    to,
    'Reset your password',
    name,
    'Use this link to choose a new password. It works once, for 1 hour. If you did not ask for this, ignore this email.',
    ['Reset password', pageUrl('/reset-password', token)],
  );

export const passwordChangedEmail = (to: string, name: string) =>
  layout(
    to,
    'Your password was changed',
    name,
    'Your password was just changed. If this was not you, reset it immediately.',
    ['Reset password', pageUrl('/forgot-password')],
  );
