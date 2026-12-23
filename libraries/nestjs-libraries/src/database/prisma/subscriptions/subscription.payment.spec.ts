import { Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { PrismaTransaction } from '../prisma.service';
import type { IntegrationService } from '../integrations/integration.service';
import type { OrganizationService } from '../organizations/organization.service';
import { SubscriptionRepository } from './subscription.repository';
import { SubscriptionService } from './subscription.service';

jest.mock('../integrations/integration.service', () => ({
  IntegrationService: class {},
}));
jest.mock('../organizations/organization.service', () => ({
  OrganizationService: class {},
}));

const start = new Date('2026-06-15T12:00:00Z');
const firstPayment = {
  organizationId: 'org-1',
  provider: 'yoco',
  paymentId: 'p_1',
  checkoutId: 'checkout_1',
  identifier: 'p_1',
  allowNewPeriod: true,
  totalChannels: 5,
  tier: 'STANDARD',
  period: 'MONTHLY',
} as const;

type Current = {
  provider: string;
  identifier: string;
  cancelAt: Date;
  subscriptionTier: string;
  isLifetime: boolean;
};

describe('applying a subscription payment', () => {
  function setup(existing?: Current) {
    let current = existing;
    let payments = new Map<string, string>();
    const upsert = jest.fn();
    const deleteSubscription = jest.fn();
    const changeActiveCron = jest.fn();
    const insertPayment = jest.fn();
    const transaction = jest.fn(
      async (run: (tx: unknown) => Promise<boolean>) => {
        let next = current;
        const records = new Map(payments);
        const result = await run({
          subscriptionPayment: {
            findUnique: jest.fn(async ({ where: { provider_paymentId } }) => {
              const organizationId = records.get(provider_paymentId.paymentId);
              return organizationId ? { organizationId } : null;
            }),
            create: jest.fn(async ({ data }) => {
              await insertPayment(data);
              records.set(data.paymentId, data.organizationId);
            }),
          },
          subscription: {
            findFirst: jest.fn(async () => current ?? null),
            upsert: jest.fn(async ({ update }) => {
              upsert(update);
              next = update;
            }),
            deleteMany: jest.fn(async ({ where }) => {
              deleteSubscription(where);
              next = undefined;
              return { count: 1 };
            }),
          },
          organization: { update: jest.fn() },
        });
        current = next;
        payments = records;
        return result;
      }
    );
    const repository = new SubscriptionRepository(
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      { model: { $transaction: transaction } } as unknown as PrismaTransaction
    );
    const service = new SubscriptionService(
      repository,
      {
        getIntegrationsList: jest.fn().mockResolvedValue([]),
        getAllIntegrationsList: jest.fn().mockResolvedValue([]),
        changeActiveCron,
      } as unknown as IntegrationService,
      {} as OrganizationService
    );
    return {
      service,
      transaction,
      upsert,
      insertPayment,
      deleteSubscription,
      changeActiveCron,
    };
  }

  beforeEach(() => jest.useFakeTimers({ now: start }));
  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  it('applies each payment once, including after another renewal and after expiry', async () => {
    const {
      service,
      upsert,
      insertPayment,
      deleteSubscription,
      changeActiveCron,
    } = setup();
    await expect(service.applyPaidPeriod(firstPayment)).resolves.toBe(true);
    await expect(
      service.applyPaidPeriod({ ...firstPayment, identifier: 'checkout_1' })
    ).resolves.toBe(true);
    await expect(
      service.applyPaidPeriod({
        ...firstPayment,
        paymentId: 'p_2',
        checkoutId: 'checkout_2',
        identifier: 'p_2',
      })
    ).resolves.toBe(true);
    await expect(service.applyPaidPeriod(firstPayment)).resolves.toBe(true);
    await expect(
      service.expireSubscriptionByOrgId(
        'org-1',
        'yoco',
        new Date('2026-08-16T00:00:00Z')
      )
    ).resolves.toBe(true);
    expect(deleteSubscription).toHaveBeenCalledWith({
      organizationId: 'org-1',
      provider: 'yoco',
    });
    expect(changeActiveCron).toHaveBeenCalledWith('org-1');
    await expect(service.applyPaidPeriod(firstPayment)).resolves.toBe(true);
    expect(upsert.mock.calls.map(([row]) => row.cancelAt)).toEqual([
      new Date('2026-07-15T12:00:00Z'),
      new Date('2026-08-15T12:00:00Z'),
    ]);
    expect(insertPayment).toHaveBeenCalledTimes(2);
  });

  it('records a matching legacy checkout without crediting another period', async () => {
    const { service, upsert, insertPayment } = setup({
      provider: 'yoco',
      identifier: 'checkout_1',
      cancelAt: start,
      subscriptionTier: 'STANDARD',
      isLifetime: false,
    });
    await expect(
      service.applyPaidPeriod({ ...firstPayment, allowNewPeriod: false })
    ).resolves.toBe(true);
    expect(upsert).not.toHaveBeenCalled();
    expect(insertPayment).toHaveBeenCalledTimes(1);
  });

  it.each([
    undefined,
    {
      provider: 'yoco',
      identifier: 'p_2',
      cancelAt: new Date('2026-08-15T12:00:00Z'),
      subscriptionTier: 'STANDARD',
      isLifetime: false,
    },
  ])('does not grant an unmatched pre-ledger payment (%j)', async (current) => {
    const { service, upsert, insertPayment } = setup(current);
    await expect(
      service.applyPaidPeriod({ ...firstPayment, allowNewPeriod: false })
    ).resolves.toBe(false);
    expect(upsert).not.toHaveBeenCalled();
    expect(insertPayment).not.toHaveBeenCalled();
  });

  it('leaves a renewal intact when expiry sees a stale sweep result', async () => {
    const { service, transaction, upsert } = setup();
    await service.applyPaidPeriod(firstPayment);
    await expect(
      service.expireSubscriptionByOrgId('org-1', 'yoco', start)
    ).resolves.toBe(false);
    expect(transaction).toHaveBeenLastCalledWith(expect.any(Function), {
      isolationLevel: 'Serializable',
    });
    expect(upsert).toHaveBeenCalledTimes(1);
  });

  it('does not apply a payment already recorded for a different organization', async () => {
    const { service, upsert } = setup();
    await expect(service.applyPaidPeriod(firstPayment)).resolves.toBe(true);
    await expect(
      service.applyPaidPeriod({ ...firstPayment, organizationId: 'org-2' })
    ).resolves.toBe(false);
    expect(upsert).toHaveBeenCalledTimes(1);
  });

  it('retries a serializable conflict', async () => {
    const { service, transaction } = setup();
    transaction.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError('conflict', {
        code: 'P2034',
        clientVersion: '6.5.0',
      })
    );
    await expect(service.applyPaidPeriod(firstPayment)).resolves.toBe(true);
    expect(transaction).toHaveBeenCalledTimes(2);
    expect(transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: 'Serializable',
    });
  });

  it('does not acknowledge a partial write and allows a retry', async () => {
    const { service, insertPayment, upsert } = setup();
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    insertPayment.mockRejectedValueOnce(new Error('payment store unavailable'));
    await expect(service.applyPaidPeriod(firstPayment)).resolves.toBe(false);
    await expect(service.applyPaidPeriod(firstPayment)).resolves.toBe(true);
    expect(upsert.mock.calls.map(([row]) => row.cancelAt)).toEqual([
      new Date('2026-07-15T12:00:00Z'),
      new Date('2026-07-15T12:00:00Z'),
    ]);
  });
});
