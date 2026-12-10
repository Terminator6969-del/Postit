// Modified for PostitZA (fork of Postiz, AGPL-3.0). See NOTICE.
import { Module } from '@nestjs/common';
import { CommandModule as ExternalCommandModule } from 'nestjs-command';
import { DatabaseModule } from '@postitza/nestjs-libraries/database/prisma/database.module';
import { RefreshTokens } from './tasks/refresh.tokens';
import { ConfigurationTask } from './tasks/configuration';
import { AgentRun } from './tasks/agent.run';
import { ExpireSubscriptions } from './tasks/expire.subscriptions';
import { SubscriptionReminders } from './tasks/subscription.reminders';
import { AgentModule } from '@postitza/nestjs-libraries/agent/agent.module';
import { getTemporalModule } from '@postitza/nestjs-libraries/temporal/temporal.module';

@Module({
  // The command tasks share the database services, and those depend on the
  // Temporal client (notifications, email). Without it the container cannot
  // resolve NotificationService and every cron task dies at boot.
  imports: [ExternalCommandModule, DatabaseModule, AgentModule, getTemporalModule(false)],
  controllers: [],
  providers: [
    RefreshTokens,
    ConfigurationTask,
    AgentRun,
    ExpireSubscriptions,
    SubscriptionReminders,
  ],
  get exports() {
    return [...this.imports, ...this.providers];
  },
})
export class CommandModule {}
