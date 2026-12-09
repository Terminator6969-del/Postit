import type { SubscriptionService } from '@postitza/nestjs-libraries/database/prisma/subscriptions/subscription.service';
import type { PaymentProviderManager } from '@postitza/nestjs-libraries/services/payment/payment.provider.manager';
import { PaymentService } from './payment.service';

jest.mock(
  '@postitza/nestjs-libraries/database/prisma/subscriptions/subscription.service',
  () => ({ SubscriptionService: class {} })
);
jest.mock(
  '@postitza/nestjs-libraries/services/payment/payment.provider.manager',
  () => ({ PaymentProviderManager: class {} })
);

const prepaid = {
  autoRenews: false,
  supportsPortal: false,
  supportsTrials: false,
  supportsCancellation: false,
  supportsInvoices: false,
};
const recurring = {
  autoRenews: true,
  supportsPortal: true,
  supportsTrials: true,
  supportsCancellation: true,
  supportsInvoices: true,
};

describe('PaymentService capabilities', () => {
  function setup(subscription?: { provider: string }) {
    const webDefault = { provider: { platform: 'web', capabilities: prepaid } };
    const mobile = { platform: 'mobile', capabilities: recurring };
    const manager = {
      getProvider: jest.fn((name: string) =>
        name === 'app-store' ? mobile : webDefault.provider
      ),
      getDefaultProvider: jest.fn(() => webDefault),
    };
    const service = new PaymentService(
      manager as unknown as PaymentProviderManager,
      {
        getSubscriptionByOrganizationId: jest
          .fn()
          .mockResolvedValue(subscription),
      } as unknown as SubscriptionService
    );
    return { service, manager };
  }

  it('returns the default web provider capabilities when nothing is subscribed', async () => {
    await expect(setup().service.getCapabilities('org-1', 'web')).resolves.toBe(
      prepaid
    );
  });

  it('returns the capabilities of the provider that owns the subscription', async () => {
    await expect(
      setup({ provider: 'yoco' }).service.getCapabilities('org-1', 'web')
    ).resolves.toBe(prepaid);
  });

  it('falls back to the platform default instead of failing on a platform mismatch', async () => {
    const { service } = setup({ provider: 'app-store' });
    await expect(service.getCapabilities('org-1', 'web')).resolves.toBe(
      prepaid
    );
  });
});
