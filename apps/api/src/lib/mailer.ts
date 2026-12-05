import { env, isProduction, isTest } from '../config/env';
import { logger } from './logger';

export interface Mail {
  to: string;
  subject: string;
  html: string;
  text: string;
}

/** In tests, emails land here instead of being sent. */
export const testOutbox: Mail[] = [];

async function deliver(mail: Mail) {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: env.EMAIL_FROM, ...mail }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`Resend responded ${res.status}`);
}

/**
 * Sends an email in the background with retries. It never throws: a mail problem must not
 * undo the action that triggered it, and not waiting keeps response times uniform.
 */
export function sendMail(mail: Mail): void {
  if (isTest) {
    testOutbox.push(mail);
    return;
  }
  if (!env.RESEND_API_KEY) {
    // Local development without a Resend account: print the email (links included).
    if (!isProduction) logger.info(`📧 To: ${mail.to} | ${mail.subject}\n${mail.text}`);
    return;
  }
  void (async () => {
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        return await deliver(mail);
      } catch (err) {
        logger.warn({ err, attempt, subject: mail.subject }, 'Email send failed');
        if (attempt < 3) await new Promise((r) => setTimeout(r, attempt * 2000));
      }
    }
    logger.error({ subject: mail.subject }, 'Email permanently failed');
  })();
}
