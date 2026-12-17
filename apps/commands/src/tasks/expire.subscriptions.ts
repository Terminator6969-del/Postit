// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
import { Command } from 'nestjs-command';
import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '@postitza/nestjs-libraries/database/prisma/prisma.service';
import { SubscriptionService } from '@postitza/nestjs-libraries/database/prisma/subscriptions/subscription.service';
import {
  STARTER_TRIAL_PROVIDER,
  YOCO_PROVIDER,
} from '@postitza/nestjs-libraries/services/payment/payment.providers';

/**
 * Yoco bills one period at a time and cannot charge a stored card, so nothing
 * upstream will ever revoke access. This sweeper is what ends a plan.
 *
 * Upstream Postiz writes `cancelAt` but never reads it — with Stripe the
 * subscription webhook does the revocation. With period billing the clock has
 * to be enforced here, otherwise a single R199 payment buys the product
 * forever.
 *
 * Run hourly from cron:
 *   pnpm --filter ./apps/commands run start expire-subscriptions
 */
@Injectable()
export class ExpireSubscriptions {
  private readonly _logger = new Logger(ExpireSubscriptions.name);

  constructor(
    private _prisma: PrismaService,
    private _subscriptionService: SubscriptionService
  ) {}

  @Command({
    command: 'expire-subscriptions',
    describe: 'Drop Yoco plans and starter trials whose period has ended',
  })
  async expire() {
    const now = new Date();

    // `lt` alone excludes NULL rows, so only dated subscriptions are swept.
    const expired = await this._prisma.subscription.findMany({
      where: {
        provider: { in: [YOCO_PROVIDER, STARTER_TRIAL_PROVIDER] },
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

    let expiredCount = 0;
    for (const subscription of expired) {
      try {
        const expired = await this._subscriptionService.expireSubscriptionByOrgId(
          subscription.organizationId,
          subscription.provider,
          now
        );
        if (!expired) continue;

        expiredCount++;
        this._logger.log(
          `Expired ${subscription.subscriptionTier} for org ${
            subscription.organizationId
          } (period ended ${subscription.cancelAt?.toISOString()})`
        );
      } catch (error) {
        // One bad row must not stop the sweep — the next run retries it.
        this._logger.error(
          `Failed to expire org ${subscription.organizationId}`,
          error as any
        );
      }
    }

    this._logger.log(
      `expire-subscriptions: ${expiredCount} plan(s) expired`
    );

    return true;
  }
}
