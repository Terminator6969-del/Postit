// Modified for PostitZA (fork of Postiz, AGPL-3.0). See NOTICE.
import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { AuthService } from '@postitza/backend/services/auth/auth.service';
import { PoliciesGuard } from '@postitza/backend/services/auth/permissions/permissions.guard';
import { PermissionsService } from '@postitza/backend/services/auth/permissions/permissions.service';
import { IntegrationManager } from '@postitza/nestjs-libraries/integrations/integration.manager';
import { UploadModule } from '@postitza/nestjs-libraries/upload/upload.module';
import { OpenaiService } from '@postitza/nestjs-libraries/openai/openai.service';
import { ExtractContentService } from '@postitza/nestjs-libraries/openai/extract.content.service';
import { CodesService } from '@postitza/nestjs-libraries/services/codes.service';
import { PublicIntegrationsController } from '@postitza/backend/public-api/routes/v1/public.integrations.controller';
import { PublicAuthMiddleware } from '@postitza/backend/services/auth/public.auth.middleware';
import { SuperAdminGuard } from '@postitza/backend/services/auth/super.admin.guard';

const authenticatedController = [PublicIntegrationsController];
@Module({
  imports: [UploadModule],
  controllers: process.env.MCP_ONLY ? [] : [...authenticatedController],
  providers: [
    AuthService,
    OpenaiService,
    ExtractContentService,
    PoliciesGuard,
    PermissionsService,
    CodesService,
    IntegrationManager,
    SuperAdminGuard,
  ],
  get exports() {
    return [...this.imports, ...this.providers];
  },
})
export class PublicApiModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(PublicAuthMiddleware).forRoutes(...authenticatedController);
  }
}

