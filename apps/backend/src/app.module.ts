// Modified for PostitZA (fork of Postiz, AGPL-3.0). See NOTICE.
import { Global, Module } from '@nestjs/common';
import { DatabaseModule } from '@postitza/nestjs-libraries/database/prisma/database.module';
import { ApiModule } from '@postitza/backend/api/api.module';
import { APP_GUARD } from '@nestjs/core';
import { PoliciesGuard } from '@postitza/backend/services/auth/permissions/permissions.guard';
import { PublicApiModule } from '@postitza/backend/public-api/public.api.module';
import { ThrottlerBehindProxyGuard } from '@postitza/nestjs-libraries/throttler/throttler.provider';
import { ThrottlerModule } from '@nestjs/throttler';
import { AgentModule } from '@postitza/nestjs-libraries/agent/agent.module';
import { ThirdPartyModule } from '@postitza/nestjs-libraries/3rdparties/thirdparty.module';
import { VideoModule } from '@postitza/nestjs-libraries/videos/video.module';
import { SentryModule } from '@sentry/nestjs/setup';
import { FILTER } from '@postitza/nestjs-libraries/sentry/sentry.exception';
import { ChatModule } from '@postitza/nestjs-libraries/chat/chat.module';
import { getTemporalModule } from '@postitza/nestjs-libraries/temporal/temporal.module';
import { TemporalRegisterMissingSearchAttributesModule } from '@postitza/nestjs-libraries/temporal/temporal.register';
import { InfiniteWorkflowRegisterModule } from '@postitza/nestjs-libraries/temporal/infinite.workflow.register';
import { ThrottlerStorageRedisService } from '@nest-lab/throttler-storage-redis';
import { ioRedis } from '@postitza/nestjs-libraries/redis/redis.service';

@Global()
@Module({
  imports: [
    SentryModule.forRoot(),
    DatabaseModule,
    ApiModule,
    PublicApiModule,
    AgentModule,
    ThirdPartyModule,
    VideoModule,
    ChatModule,
    getTemporalModule(false),
    TemporalRegisterMissingSearchAttributesModule,
    InfiniteWorkflowRegisterModule,
    ThrottlerModule.forRoot({
      throttlers: [
        {
          ttl: 3600000,
          limit: process.env.API_LIMIT ? Number(process.env.API_LIMIT) : 90,
        },
      ],
      storage: new ThrottlerStorageRedisService(ioRedis),
    }),
  ],
  controllers: [],
  providers: [
    FILTER,
    {
      provide: APP_GUARD,
      useClass: ThrottlerBehindProxyGuard,
    },
    {
      provide: APP_GUARD,
      useClass: PoliciesGuard,
    },
  ],
  exports: [
    DatabaseModule,
    ApiModule,
    PublicApiModule,
    AgentModule,
    ThrottlerModule,
    ChatModule,
  ],
})
export class AppModule {}
