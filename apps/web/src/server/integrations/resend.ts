import "server-only";
import type { Fetch } from "./google-oauth";

/** Resend's shared sender; it can only write to the Resend account's own address. */
export const REMINDER_SENDER = "onboarding@resend.dev";

export class EmailNotSentError extends Error {
  constructor(readonly status: number) {
    super(`Resend answered ${status}`);
    this.name = "EmailNotSentError";
  }
}

/** Sends one plain-text email. The same key never sends twice within a day. */
export async function sendEmail(
  apiKey: string,
  {
    to,
    subject,
    text,
    idempotencyKey,
  }: { to: string; subject: string; text: string; idempotencyKey: string },
  fetchImpl: Fetch = fetch,
): Promise<void> {
  const response = await fetchImpl("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      authorization: `Bearer ${apiKey}`,
      "content-type": "application/json",
      "idempotency-key": idempotencyKey,
    },
    body: JSON.stringify({
      from: `Callback <${REMINDER_SENDER}>`,
      to,
      subject,
      text,
    }),
    signal: AbortSignal.timeout(5_000),
  });
  if (!response.ok) throw new EmailNotSentError(response.status);
}
