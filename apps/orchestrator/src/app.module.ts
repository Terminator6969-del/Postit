// Modified for PostitZA (fork of Postiz, AGPL-3.0). See NOTICE.
import { Module } from '@nestjs/common';
import { PostActivity } from '@postitza/orchestrator/activities/post.activity';
import { getTemporalModule } from '@postitza/nestjs-libraries/temporal/temporal.module';
import { DatabaseModule } from '@postitza/nestjs-libraries/database/prisma/database.module';
import { AutopostActivity } from '@postitza/orchestrator/activities/autopost.activity';
import { EmailActivity } from '@postitza/orchestrator/activities/email.activity';
import { IntegrationsActivity } from '@postitza/orchestrator/activities/integrations.activity';
import { VideoActivity } from '@postitza/orchestrator/activities/video.activity';
import { MediaActivity } from '@postitza/orchestrator/activities/media.activity';
import { ClippingActivity } from '@postitza/orchestrator/activities/clipping.activity';
import { VideoModule } from '@postitza/nestjs-libraries/videos/video.module';
import { HealthController } from '@postitza/orchestrator/health.controller';

const activities = [
  PostActivity,
  AutopostActivity,
  EmailActivity,
  IntegrationsActivity,
  VideoActivity,
  MediaActivity,
  ClippingActivity,
];
@Module({
  imports: [
    DatabaseModule,
    VideoModule,
    getTemporalModule(true, require.resolve('./workflows'), activities),
  ],
  controllers: [HealthController],
  providers: [...activities],
  get exports() {
    return [...this.providers, ...this.imports];
  },
})
export class AppModule {}
