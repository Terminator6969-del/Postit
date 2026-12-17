import { Logger } from '@nestjs/common';
import type { PrismaService } from '@postitza/nestjs-libraries/database/prisma/prisma.service';
import type { SubscriptionService } from '@postitza/nestjs-libraries/database/prisma/subscriptions/subscription.service';
import { ExpireSubscriptions } from './expire.subscriptions';

// The command only needs the injected methods below, not their Nest/Prisma graph.
jest.mock('@postitza/nestjs-libraries/database/prisma/prisma.service', () => ({
  PrismaService: class PrismaService {},
}));
jest.mock(
  '@postitza/nestjs-libraries/database/prisma/subscriptions/subscription.service',
  () => ({ SubscriptionService: class SubscriptionService {} })
);

describe(ExpireSubscriptions.name, () => {
  const now = new Date('2026-02-15T10:00:00.000Z');
  const findMany = jest.fn();
  const expireSubscriptionByOrgId = jest.fn();
  let command: ExpireSubscriptions;

  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(now);
    findMany.mockReset().mockResolvedValue([]);
    expireSubscriptionByOrgId.mockReset().mockResolvedValue(true);
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    command = new ExpireSubscriptions(
      { subscription: { findMany } } as unknown as PrismaService,
      { expireSubscriptionByOrgId } as unknown as SubscriptionService
    );
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('queries active Yoco and starter-trial subscriptions with cancelAt strictly before the current time', async () => {
    await command.expire();

    expect(findMany).toHaveBeenCalledTimes(1);
    expect(findMany).toHaveBeenCalledWith({
      where: {
        provider: { in: ['yoco', 'starter-trial'] },
        deletedAt: null,
        cancelAt: { lt: now },
      },
      select: {
        organizationId: true,
        subscriptionTier: true,
        cancelAt: true,
        provider: true,
      },
    });
    expect(expireSubscriptionByOrgId).not.toHaveBeenCalled();
  });

  it('logs a rejected deletion and still expires the next organization', async () => {
    const cancelAt = new Date(now.getTime() - 1);
    findMany.mockResolvedValue([
      {
        organizationId: 'org-fails',
        subscriptionTier: 'STANDARD',
        cancelAt,
        provider: 'yoco',
      },
      {
        organizationId: 'org-next',
        subscriptionTier: 'PRO',
        cancelAt,
        provider: 'yoco',
      },
    ]);
    const error = new Error('could not expire subscription');
    expireSubscriptionByOrgId.mockRejectedValueOnce(error);

    await expect(command.expire()).resolves.toBe(true);

    expect(expireSubscriptionByOrgId.mock.calls).toEqual([
      ['org-fails', 'yoco', now],
      ['org-next', 'yoco', now],
    ]);
    expect(Logger.prototype.error).toHaveBeenCalledWith(
      'Failed to expire org org-fails',
      error
    );
    expect(Logger.prototype.log).toHaveBeenCalledWith(
      expect.stringContaining('Expired PRO for org org-next')
    );
  });
});
