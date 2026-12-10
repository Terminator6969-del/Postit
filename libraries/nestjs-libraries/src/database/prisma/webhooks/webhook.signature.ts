import { createHmac, randomBytes, randomUUID } from 'crypto';

// Same shape as the Yoco webhook we verify: `whsec_` + base64 key, header
// `webhook-signature: v1,<base64>`, signed payload `${id}.${timestamp}.${body}`.
// Customers can reuse the verifier they already wrote for any Standard
// Webhooks sender.
export const generateWebhookSecret = () =>
  `whsec_${randomBytes(24).toString('base64')}`;

export const signWebhookPayload = (
  secret: string,
  id: string,
  timestamp: number | string,
  body: string
) => {
  const key = Buffer.from(secret.replace(/^whsec_/, ''), 'base64');
  const signature = createHmac('sha256', key)
    .update(`${id}.${timestamp}.${body}`)
    .digest('base64');

  return `v1,${signature}`;
};

// The headers a receiver needs, built together so the signature can never be
// computed over a different body or timestamp than the one that is sent.
export const signedWebhookHeaders = (
  secret: string,
  body: string,
  options: { id?: string; timestamp?: number } = {}
) => {
  const id = options.id ?? randomUUID();
  const timestamp =
    options.timestamp ?? Math.floor(Date.now() / 1000);

  return {
    id,
    timestamp,
    headers: {
      'Content-Type': 'application/json',
      'User-Agent': 'PostitZA-Webhooks/1',
      'webhook-id': id,
      'webhook-timestamp': String(timestamp),
      'webhook-signature': signWebhookPayload(secret, id, timestamp, body),
    },
  };
};
