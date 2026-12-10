import {
  generateWebhookSecret,
  signWebhookPayload,
  signedWebhookHeaders,
} from './webhook.signature';

describe('webhook signatures', () => {
  it('matches the documented Standard Webhooks construction', () => {
    // Vector computed independently of the implementation:
    // HMAC-SHA256(base64decode(secret), `${id}.${timestamp}.${body}`), base64.
    expect(
      signWebhookPayload(
        'whsec_dGVzdC1zZWNyZXQ=',
        'msg_1',
        1700000000,
        '{"hello":"world"}'
      )
    ).toBe('v1,r+cHjRz0XErrHiJRQ/FAKXtxWEOStdPNWyScMeVfOG8=');
  });

  it('binds the signature to the body, the id and the timestamp', () => {
    const secret = generateWebhookSecret();
    const base = signWebhookPayload(secret, 'msg_1', 1700000000, '{"a":1}');

    expect(
      signWebhookPayload(secret, 'msg_1', 1700000000, '{"a":2}')
    ).not.toBe(base);
    expect(signWebhookPayload(secret, 'msg_2', 1700000000, '{"a":1}')).not.toBe(
      base
    );
    expect(signWebhookPayload(secret, 'msg_1', 1700000001, '{"a":1}')).not.toBe(
      base
    );
  });

  it('builds headers a receiver can verify against the body it got', () => {
    const body = JSON.stringify({ id: 'post-1', content: '<p>hi</p>' });
    const { id, timestamp, headers } = signedWebhookHeaders(
      'whsec_dGVzdC1zZWNyZXQ=',
      body
    );

    expect(headers['webhook-id']).toBe(id);
    expect(headers['webhook-timestamp']).toBe(String(timestamp));
    expect(headers['Content-Type']).toBe('application/json');
    expect(headers['webhook-signature']).toBe(
      signWebhookPayload('whsec_dGVzdC1zZWNyZXQ=', id, timestamp, body)
    );
  });

  it('generates a prefixed, base64 secret every time', () => {
    const first = generateWebhookSecret();
    const second = generateWebhookSecret();

    expect(first).toMatch(/^whsec_[A-Za-z0-9+/=]+$/);
    expect(first).not.toBe(second);
    // The prefix is not part of the key material.
    expect(
      Buffer.from(first.replace(/^whsec_/, ''), 'base64').length
    ).toBeGreaterThan(16);
  });
});
