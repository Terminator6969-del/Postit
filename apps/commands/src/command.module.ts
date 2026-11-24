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

@Module({
  imports: [ExternalCommandModule, DatabaseModule, AgentModule],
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
