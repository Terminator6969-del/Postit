// Modified for PostitZA (fork of Postiz, AGPL-3.0). See NOTICE.
import { Command } from 'nestjs-command';
import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '@postitza/nestjs-libraries/database/prisma/prisma.service';
import { EmailService } from '@postitza/nestjs-libraries/services/email.service';
import { YOCO_PROVIDER } from '@postitza/nestjs-libraries/services/payment/payment.providers';

const DAY = 24 * 60 * 60 * 1000;

/**
 * Yoco has no card-on-file, so nothing renews silently. Email the admin of
 * each organisation three days before the paid period ends with a one-click
 * link back to billing. Without this, month-one churn is effectively 100%.
 *
 * Run once a day from cron, at the same hour every day:
 *   0 8 * * * cd /srv/postitza && node apps/commands/dist/apps/command/src/main.js subscription-reminders
 *
 * The query window is one day wide so a daily run sends one reminder, not a
 * reminder on every run of the week. A missed run means a missed reminder —
 * there is no reminder-log table to catch up from.
 */
@Injectable()
export class SubscriptionReminders {
  private readonly _logger = new Logger(SubscriptionReminders.name);

  constructor(
    private _prisma: PrismaService,
    private _email: EmailService
  ) {}

  @Command({
    command: 'subscription-reminders',
    describe: 'Email Yoco customers three days before their plan expires',
  })
  async remind() {
    const now = Date.now();
    const windowStart = new Date(now + 3 * DAY);
    const windowEnd = new Date(now + 4 * DAY);
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:4200';

    const subscriptions = await this._prisma.subscription.findMany({
      where: {
        provider: YOCO_PROVIDER,
        deletedAt: null,
        cancelAt: { gte: windowStart, lt: windowEnd },
      },
      select: {
        subscriptionTier: true,
        cancelAt: true,
        organization: {
          select: {
            users: {
              where: { disabled: false, role: 'ADMIN' },
              select: { user: { select: { email: true } } },
            },
          },
        },
      },
    });

    let sent = 0;
    for (const subscription of subscriptions) {
      const to = subscription.organization.users
        .map((membership) => membership.user.email)
        .filter(Boolean)
        .join(',');
      if (!to) continue;

      const endDate = subscription.cancelAt!.toISOString().slice(0, 10);
      const html = `
        <p>Your PostitZA ${subscription.subscriptionTier} period ends on ${endDate}.</p>
        <p>Yoco does not auto-renew. Pay again before that date to keep your plan.</p>
        <p><a href="${frontendUrl}/billing">Renew your plan</a></p>
      `;

      try {
        await this._email.sendEmailSync(
          to,
          'Your PostitZA plan ends in 3 days',
          html
        );
        sent += 1;
      } catch (error) {
        this._logger.error('Failed to send renewal reminder', error as any);
      }
    }

    this._logger.log(
      `subscription-reminders: ${sent}/${subscriptions.length} reminder(s) sent`
    );
    return true;
  }
}
