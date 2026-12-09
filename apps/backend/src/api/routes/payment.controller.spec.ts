import { Logger, UnauthorizedException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PaymentService } from '@postitza/nestjs-libraries/services/payment/payment.service';
import { PaymentController } from './payment.controller';

jest.mock(
  '@postitza/nestjs-libraries/services/payment/payment.service',
  () => ({
    PaymentService: class {},
  })
);

it('returns retryable HTTP status on provisioning failure and keeps signature errors distinct', async () => {
  const webhook = jest.fn();
  const module = await Test.createTestingModule({
    controllers: [PaymentController],
    providers: [{ provide: PaymentService, useValue: { webhook } }],
  }).compile();
  const app = module.createNestApplication({ rawBody: true });
  const logger = jest
    .spyOn(Logger.prototype, 'error')
    .mockImplementation(() => {});
  try {
    await app.listen(0, '127.0.0.1');
    const url = `${await app.getUrl()}/payment/yoco`;
    const send = () =>
      fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{"test":true}',
      });

    webhook.mockResolvedValueOnce({ ok: true });
    const acknowledged = await send();
    expect(acknowledged.status).toBe(201);
    await expect(acknowledged.json()).resolves.toEqual({ ok: true });
    expect(webhook).toHaveBeenCalledWith(
      'yoco',
      Buffer.from('{"test":true}'),
      expect.any(Object)
    );

    webhook.mockResolvedValueOnce({ ok: false });
    const retryable = await send();
    expect(retryable.status).toBe(503);
    await expect(retryable.json()).resolves.toEqual({ ok: false });

    webhook.mockRejectedValueOnce(new UnauthorizedException());
    const unauthorized = await send();
    expect(unauthorized.status).toBe(401);
    await expect(unauthorized.json()).resolves.toEqual({ ok: false });

    webhook.mockRejectedValueOnce(new Error('private error detail'));
    const unexpected = await send();
    expect(unexpected.status).toBe(500);
    await expect(unexpected.json()).resolves.toEqual({ ok: false });
  } finally {
    await app.close();
    logger.mockRestore();
  }
});
