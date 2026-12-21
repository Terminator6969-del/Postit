// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { AuthController } from '@postitza/backend/api/routes/auth.controller';
import { AuthService } from '@postitza/backend/services/auth/auth.service';
import { UsersController } from '@postitza/backend/api/routes/users.controller';
import { AuthMiddleware } from '@postitza/backend/services/auth/auth.middleware';
import { PaymentController } from '@postitza/backend/api/routes/payment.controller';
import { PaymentService } from '@postitza/nestjs-libraries/services/payment/payment.service';
import { PaymentProviderManager } from '@postitza/nestjs-libraries/services/payment/payment.provider.manager';
import { AnalyticsController } from '@postitza/backend/api/routes/analytics.controller';
import { PoliciesGuard } from '@postitza/backend/services/auth/permissions/permissions.guard';
import { PermissionsService } from '@postitza/backend/services/auth/permissions/permissions.service';
import { IntegrationsController } from '@postitza/backend/api/routes/integrations.controller';
import { IntegrationManager } from '@postitza/nestjs-libraries/integrations/integration.manager';
import { SettingsController } from '@postitza/backend/api/routes/settings.controller';
import { PostsController } from '@postitza/backend/api/routes/posts.controller';
import { MediaController } from '@postitza/backend/api/routes/media.controller';
import { ClippingController } from '@postitza/backend/api/routes/clipping.controller';
import { MediaWidgetController } from '@postitza/backend/api/routes/media.widget.controller';
import { UploadWidgetAuthMiddleware } from '@postitza/backend/services/auth/upload.widget.auth.middleware';
import { ClippingWidgetController } from '@postitza/backend/api/routes/clipping.widget.controller';
import { ClippingWidgetAuthMiddleware } from '@postitza/backend/services/auth/clipping.widget.auth.middleware';
import { UploadModule } from '@postitza/nestjs-libraries/upload/upload.module';
import { BillingController } from '@postitza/backend/api/routes/billing.controller';
import { NotificationsController } from '@postitza/backend/api/routes/notifications.controller';
import { OpenaiService } from '@postitza/nestjs-libraries/openai/openai.service';
import { ExtractContentService } from '@postitza/nestjs-libraries/openai/extract.content.service';
import { CodesService } from '@postitza/nestjs-libraries/services/codes.service';
import { CopilotController } from '@postitza/backend/api/routes/copilot.controller';
import { PublicController } from '@postitza/backend/api/routes/public.controller';
import { RootController } from '@postitza/backend/api/routes/root.controller';
import { TrackService } from '@postitza/nestjs-libraries/track/track.service';
import { ShortLinkService } from '@postitza/nestjs-libraries/short-linking/short.link.service';
import { WebhookController } from '@postitza/backend/api/routes/webhooks.controller';
import { SignatureController } from '@postitza/backend/api/routes/signature.controller';
import { AutopostController } from '@postitza/backend/api/routes/autopost.controller';
import { SetsController } from '@postitza/backend/api/routes/sets.controller';
import { ThirdPartyController } from '@postitza/backend/api/routes/third-party.controller';
import { HealthController } from '@postitza/backend/api/routes/health.controller';
import { NoAuthIntegrationsController } from '@postitza/backend/api/routes/no.auth.integrations.controller';
import { EnterpriseController } from '@postitza/backend/api/routes/enterprise.controller';
import { OAuthAppController } from '@postitza/backend/api/routes/oauth-app.controller';
import { ApprovedAppsController } from '@postitza/backend/api/routes/approved-apps.controller';
import {
  OAuthController,
  OAuthAuthorizedController,
} from '@postitza/backend/api/routes/oauth.controller';
import { AnnouncementsController } from '@postitza/backend/api/routes/announcements.controller';
import { AdminController } from '@postitza/backend/api/routes/admin.controller';
import { ResearchController } from '@postitza/backend/api/routes/research.controller';
import { StudioController } from '@postitza/backend/api/routes/studio.controller';
import { AuthProviderManager } from '@postitza/backend/services/auth/providers/providers.manager';
import { GithubProvider } from '@postitza/backend/services/auth/providers/github.provider';
import { GoogleProvider } from '@postitza/backend/services/auth/providers/google.provider';
import { AppleProvider } from '@postitza/backend/services/auth/providers/apple.provider';
import { FarcasterProvider } from '@postitza/backend/services/auth/providers/farcaster.provider';
import { WalletProvider } from '@postitza/backend/services/auth/providers/wallet.provider';
import { OauthProvider } from '@postitza/backend/services/auth/providers/oauth.provider';

const authenticatedController = [
  UsersController,
  AnalyticsController,
  IntegrationsController,
  SettingsController,
  PostsController,
  MediaController,
  ClippingController,
  BillingController,
  NotificationsController,
  CopilotController,
  WebhookController,
  SignatureController,
  AutopostController,
  SetsController,
  ThirdPartyController,
  OAuthAppController,
  ApprovedAppsController,
  OAuthAuthorizedController,
  AnnouncementsController,
  AdminController,
  ResearchController,
  StudioController,
];
@Module({
  imports: [UploadModule],
  controllers: process.env.MCP_ONLY
    ? [
        RootController,
        OAuthController,
        MediaWidgetController,
        ClippingWidgetController,
      ]
    : [
        RootController,
        PaymentController,
        AuthController,
        PublicController,
        HealthController,
        EnterpriseController,
        NoAuthIntegrationsController,
        OAuthController,
        MediaWidgetController,
        ClippingWidgetController,
        ...authenticatedController,
      ],
  providers: [
    AuthService,
    PaymentService,
    PaymentProviderManager,
    OpenaiService,
    ExtractContentService,
    AuthMiddleware,
    UploadWidgetAuthMiddleware,
    PoliciesGuard,
    PermissionsService,
    CodesService,
    IntegrationManager,
    TrackService,
    ShortLinkService,
    AuthProviderManager,
    GithubProvider,
    GoogleProvider,
    AppleProvider,
    FarcasterProvider,
    WalletProvider,
    OauthProvider,
  ],
  get exports() {
    return [...this.imports, ...this.providers];
  },
})
export class ApiModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(AuthMiddleware).forRoutes(...authenticatedController);
    consumer.apply(UploadWidgetAuthMiddleware).forRoutes(MediaWidgetController);
    consumer
      .apply(ClippingWidgetAuthMiddleware)
      .forRoutes(ClippingWidgetController);
  }
}
