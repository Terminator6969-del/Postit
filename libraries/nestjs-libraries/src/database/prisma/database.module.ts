// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
import { Global, Module } from '@nestjs/common';
import { PrismaRepository, PrismaService, PrismaTransaction } from './prisma.service';
import { OrganizationRepository } from '@postitza/nestjs-libraries/database/prisma/organizations/organization.repository';
import { OrganizationService } from '@postitza/nestjs-libraries/database/prisma/organizations/organization.service';
import { UsersService } from '@postitza/nestjs-libraries/database/prisma/users/users.service';
import { UsersRepository } from '@postitza/nestjs-libraries/database/prisma/users/users.repository';
import { SubscriptionService } from '@postitza/nestjs-libraries/database/prisma/subscriptions/subscription.service';
import { SubscriptionRepository } from '@postitza/nestjs-libraries/database/prisma/subscriptions/subscription.repository';
import { NotificationService } from '@postitza/nestjs-libraries/database/prisma/notifications/notification.service';
import { IntegrationService } from '@postitza/nestjs-libraries/database/prisma/integrations/integration.service';
import { IntegrationRepository } from '@postitza/nestjs-libraries/database/prisma/integrations/integration.repository';
import { PostsService } from '@postitza/nestjs-libraries/database/prisma/posts/posts.service';
import { PostsRepository } from '@postitza/nestjs-libraries/database/prisma/posts/posts.repository';
import { IntegrationManager } from '@postitza/nestjs-libraries/integrations/integration.manager';
import { MediaService } from '@postitza/nestjs-libraries/database/prisma/media/media.service';
import { MediaRepository } from '@postitza/nestjs-libraries/database/prisma/media/media.repository';
import { NotificationsRepository } from '@postitza/nestjs-libraries/database/prisma/notifications/notifications.repository';
import { EmailService } from '@postitza/nestjs-libraries/services/email.service';
import { EncryptionService } from '@postitza/nestjs-libraries/services/encryption.service';
import { PaymentService } from '@postitza/nestjs-libraries/services/payment/payment.service';
import { PaymentProviderManager } from '@postitza/nestjs-libraries/services/payment/payment.provider.manager';
import { YocoProvider } from '@postitza/nestjs-libraries/services/payment/providers/yoco.provider';
import { AttributionService } from '@postitza/nestjs-libraries/services/attribution/attribution.service';
import { AttributionProviderManager } from '@postitza/nestjs-libraries/services/attribution/attribution.provider.manager';
import { LeadJourneyProvider } from '@postitza/nestjs-libraries/services/attribution/providers/leadjourney.provider';
import { ExtractContentService } from '@postitza/nestjs-libraries/openai/extract.content.service';
import { OpenaiService } from '@postitza/nestjs-libraries/openai/openai.service';
import { DeepgramService } from '@postitza/nestjs-libraries/deepgram/deepgram.service';
import { ClippingService } from '@postitza/nestjs-libraries/database/prisma/clipping/clipping.service';
import { ClippingRepository } from '@postitza/nestjs-libraries/database/prisma/clipping/clipping.repository';
import { AgenciesService } from '@postitza/nestjs-libraries/database/prisma/agencies/agencies.service';
import { AgenciesRepository } from '@postitza/nestjs-libraries/database/prisma/agencies/agencies.repository';
import { TrackService } from '@postitza/nestjs-libraries/track/track.service';
import { ShortLinkService } from '@postitza/nestjs-libraries/short-linking/short.link.service';
import { WebhooksRepository } from '@postitza/nestjs-libraries/database/prisma/webhooks/webhooks.repository';
import { WebhooksService } from '@postitza/nestjs-libraries/database/prisma/webhooks/webhooks.service';
import { SignatureRepository } from '@postitza/nestjs-libraries/database/prisma/signatures/signature.repository';
import { SignatureService } from '@postitza/nestjs-libraries/database/prisma/signatures/signature.service';
import { AutopostRepository } from '@postitza/nestjs-libraries/database/prisma/autopost/autopost.repository';
import { AutopostService } from '@postitza/nestjs-libraries/database/prisma/autopost/autopost.service';
import { SetsService } from '@postitza/nestjs-libraries/database/prisma/sets/sets.service';
import { SetsRepository } from '@postitza/nestjs-libraries/database/prisma/sets/sets.repository';
import { ThirdPartyRepository } from '@postitza/nestjs-libraries/database/prisma/third-party/third-party.repository';
import { ThirdPartyService } from '@postitza/nestjs-libraries/database/prisma/third-party/third-party.service';
import { FalService } from '@postitza/nestjs-libraries/openai/fal.service';
import { RefreshIntegrationService } from '@postitza/nestjs-libraries/integrations/refresh.integration.service';
import { OAuthRepository } from '@postitza/nestjs-libraries/database/prisma/oauth/oauth.repository';
import { OAuthService } from '@postitza/nestjs-libraries/database/prisma/oauth/oauth.service';
import { AnnouncementsRepository } from '@postitza/nestjs-libraries/database/prisma/announcements/announcements.repository';
import { AnnouncementsService } from '@postitza/nestjs-libraries/database/prisma/announcements/announcements.service';
import { ErrorsRepository } from '@postitza/nestjs-libraries/database/prisma/errors/errors.repository';
import { ErrorsService } from '@postitza/nestjs-libraries/database/prisma/errors/errors.service';
import { AdminStatsRepository } from '@postitza/nestjs-libraries/database/prisma/admin-stats/admin-stats.repository';
import { AdminStatsService } from '@postitza/nestjs-libraries/database/prisma/admin-stats/admin-stats.service';
import { AiUsageRepository } from '@postitza/nestjs-libraries/database/prisma/ai-usage/ai.usage.repository';
import { AiUsageService } from '@postitza/nestjs-libraries/database/prisma/ai-usage/ai.usage.service';
import { ResearchRepository } from '@postitza/nestjs-libraries/database/prisma/research/research.repository';
import { ResearchVideoRepository } from '@postitza/nestjs-libraries/database/prisma/research/research.video.repository';
import { ResearchService } from '@postitza/nestjs-libraries/research/research.service';
import { YoutubeResearchClient } from '@postitza/nestjs-libraries/research/youtube.research.client';
import { VideoLibraryService } from '@postitza/nestjs-libraries/research/video.library.service';
import { ResearchGrowthService } from '@postitza/nestjs-libraries/research/research.growth.service';
import { InstagramReelService } from '@postitza/nestjs-libraries/research/instagram.reel.service';
import { VideoEffectsRepository } from '@postitza/nestjs-libraries/database/prisma/video-effects/video.effects.repository';
import { VideoEffectsService } from '@postitza/nestjs-libraries/database/prisma/video-effects/video.effects.service';

@Global()
@Module({
  imports: [],
  controllers: [],
  providers: [
    PrismaService,
    PrismaRepository,
    PrismaTransaction,
    UsersService,
    UsersRepository,
    OrganizationService,
    OrganizationRepository,
    SubscriptionService,
    SubscriptionRepository,
    NotificationService,
    NotificationsRepository,
    WebhooksRepository,
    WebhooksService,
    IntegrationService,
    IntegrationRepository,
    PostsService,
    PostsRepository,
    // Yoco is the only web payment provider, so it is the default for every
    // new subscription (PaymentProviderManager.getDefaultProvider).
    YocoProvider,
    PaymentService,
    PaymentProviderManager,
    AttributionService,
    AttributionProviderManager,
    LeadJourneyProvider,
    SignatureRepository,
    AutopostRepository,
    AutopostService,
    SignatureService,
    MediaService,
    MediaRepository,
    VideoEffectsService,
    VideoEffectsRepository,
    AgenciesService,
    AgenciesRepository,
    IntegrationManager,
    RefreshIntegrationService,
    ExtractContentService,
    OpenaiService,
    DeepgramService,
    ClippingService,
    ClippingRepository,
    FalService,
    EmailService,
    EncryptionService,
    TrackService,
    ShortLinkService,
    SetsService,
    SetsRepository,
    ThirdPartyRepository,
    ThirdPartyService,
    OAuthRepository,
    OAuthService,
    AnnouncementsRepository,
    AnnouncementsService,
    ErrorsRepository,
    ErrorsService,
    AdminStatsRepository,
    AdminStatsService,
    AiUsageRepository,
    AiUsageService,
    ResearchRepository,
    ResearchVideoRepository,
    ResearchService,
    YoutubeResearchClient,
    VideoLibraryService,
  ResearchGrowthService,
  InstagramReelService,
  ],
  get exports() {
    return this.providers;
  },
})
export class DatabaseModule {}
