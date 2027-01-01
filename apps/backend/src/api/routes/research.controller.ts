// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Organization } from '@prisma/client';
import { CheckPolicies } from '@postitza/backend/services/auth/permissions/permissions.ability';
import {
  AuthorizationActions,
  Sections,
} from '@postitza/backend/services/auth/permissions/permission.exception.class';
import { GetOrgFromRequest } from '@postitza/nestjs-libraries/user/org.from.request';
import { ResearchService } from '@postitza/nestjs-libraries/research/research.service';
import { VideoLibraryService } from '@postitza/nestjs-libraries/research/video.library.service';
import { ResearchGrowthService } from '@postitza/nestjs-libraries/research/research.growth.service';
import {
  InstagramReelService,
  isInstagramReelUrl,
} from '@postitza/nestjs-libraries/research/instagram.reel.service';
import { SubscriptionService } from '@postitza/nestjs-libraries/database/prisma/subscriptions/subscription.service';
import {
  AddResearchVideoDto,
  AnalyzeResearchVideoDto,
  CreateResearchDto,
  CreateResearchScriptDto,
  CreateVideoScriptDto,
  GenerateHooksDto,
  SaveVideoFilterDto,
  SetResearchVideoVaultDto,
  TrackChannelDto,
} from '@postitza/nestjs-libraries/dtos/research/create.research.dto';

@ApiTags('Research')
@Controller('/research')
export class ResearchController {
  constructor(
    private _researchService: ResearchService,
    private _videoLibraryService: VideoLibraryService,
    private _researchGrowthService: ResearchGrowthService,
    private _instagramReelService: InstagramReelService,
    private _subscriptionService: SubscriptionService
  ) {}

  @Get('/')
  @CheckPolicies([AuthorizationActions.Read, Sections.AI])
  list(@GetOrgFromRequest() org: Organization) {
    return this._researchService.listRuns(org.id);
  }

  @Post('/')
  @CheckPolicies([AuthorizationActions.Create, Sections.RESEARCH])
  create(@GetOrgFromRequest() org: Organization, @Body() body: CreateResearchDto) {
    return this._researchService.createRun(org, body);
  }

  @Get('/videos')
  @CheckPolicies([AuthorizationActions.Read, Sections.AI])
  listVideos(
    @GetOrgFromRequest() org: Organization,
    @Query() query: Record<string, string>
  ) {
    return this._videoLibraryService.listVideos(org.id, {
      ...query,
      platform: 'instagram',
    });
  }

  @Get('/video-scripts')
  @CheckPolicies([AuthorizationActions.Read, Sections.AI])
  listVideoScripts(@GetOrgFromRequest() org: Organization) {
    return this._videoLibraryService.listVideoScripts(org.id);
  }

  @Get('/videos/:id')
  @CheckPolicies([AuthorizationActions.Read, Sections.AI])
  getVideo(@GetOrgFromRequest() org: Organization, @Param('id') id: string) {
    return this._videoLibraryService.getVideo(org.id, id);
  }

  @Post('/videos/:id/analyze')
  @CheckPolicies([AuthorizationActions.Create, Sections.RESEARCH])
  analyzeVideo(
    @GetOrgFromRequest() org: Organization,
    @Param('id') id: string,
    @Body() body: AnalyzeResearchVideoDto
  ) {
    return this._videoLibraryService.analyzeVideo(org, id, body);
  }

  @Post('/videos/:id/script')
  @CheckPolicies([AuthorizationActions.Create, Sections.RESEARCH])
  videoScript(
    @GetOrgFromRequest() org: Organization,
    @Param('id') id: string,
    @Body() body: CreateVideoScriptDto
  ) {
    return this._videoLibraryService.createVideoScript(org, id, body);
  }

  @Post('/videos/import')
  @CheckPolicies([AuthorizationActions.Create, Sections.RESEARCH])
  importVideo(
    @GetOrgFromRequest() org: Organization,
    @Body() body: AddResearchVideoDto
  ) {
    if (!isInstagramReelUrl(body.url)) {
      throw new BadRequestException('Only Instagram Reels can be added.');
    }
    return this._instagramReelService.addReelUrl(
      org.id,
      body.url,
      body.creatorHandle
    );
  }

  @Post('/videos/:id/vault')
  @CheckPolicies([AuthorizationActions.Create, Sections.AI])
  setVault(
    @GetOrgFromRequest() org: Organization,
    @Param('id') id: string,
    @Body() body: SetResearchVideoVaultDto
  ) {
    return this._videoLibraryService.setVault(org.id, id, body.inVault);
  }

  @Get('/video-filters')
  @CheckPolicies([AuthorizationActions.Read, Sections.AI])
  listFilters(@GetOrgFromRequest() org: Organization) {
    return this._videoLibraryService.filters(org.id);
  }

  @Post('/video-filters')
  @CheckPolicies([AuthorizationActions.Create, Sections.AI])
  saveFilter(
    @GetOrgFromRequest() org: Organization,
    @Body() body: SaveVideoFilterDto
  ) {
    return this._videoLibraryService.saveFilter(org.id, body);
  }

  @Delete('/video-filters/:id')
  @CheckPolicies([AuthorizationActions.Delete, Sections.AI])
  deleteFilter(@GetOrgFromRequest() org: Organization, @Param('id') id: string) {
    return this._videoLibraryService.deleteFilter(org.id, id);
  }

  @Get('/channels')
  @CheckPolicies([AuthorizationActions.Read, Sections.AI])
  listChannels(
    @GetOrgFromRequest() org: Organization,
    @Query() query: Record<string, string>
  ) {
    return this._researchGrowthService.listChannels(org.id, query);
  }

  @Post('/channels/track')
  @CheckPolicies([AuthorizationActions.Create, Sections.AI])
  setChannelTracked(
    @GetOrgFromRequest() org: Organization,
    @Body() body: TrackChannelDto
  ) {
    return this._researchGrowthService.setTracked(org.id, body);
  }

  @Get('/hooks')
  @CheckPolicies([AuthorizationActions.Read, Sections.AI])
  getHooks(@GetOrgFromRequest() org: Organization) {
    return this._researchGrowthService.getHooks(org.id);
  }

  @Post('/hooks/generate')
  @CheckPolicies([AuthorizationActions.Create, Sections.RESEARCH])
  generateHooks(
    @GetOrgFromRequest() org: Organization,
    @Body() body: GenerateHooksDto
  ) {
    return this._researchGrowthService.generateHooks(org, body);
  }

  @Get('/instagram/videos')
  @CheckPolicies([AuthorizationActions.Read, Sections.AI])
  listInstagramVideos(
    @GetOrgFromRequest() org: Organization,
    @Query() query: Record<string, string>
  ) {
    return this._videoLibraryService.listTrackedInstagramVideos(org.id, query);
  }

  @Post('/instagram/sync')
  @CheckPolicies([AuthorizationActions.Create, Sections.RESEARCH])
  async syncInstagram(@GetOrgFromRequest() org: Organization) {
    const charge = await this._subscriptionService.chargeAction(
      org,
      'instagram_refresh'
    );
    try {
      const result = await this._instagramReelService.sync(org.id);
      if (!result.connected || result.noTracked || !result.synced) {
        await this._subscriptionService.refundAction(org.id, charge);
      }
      return result;
    } catch (error) {
      await this._subscriptionService.refundAction(org.id, charge);
      throw error;
    }
  }

  @Get('/:id')
  @CheckPolicies([AuthorizationActions.Read, Sections.AI])
  get(@GetOrgFromRequest() org: Organization, @Param('id') id: string) {
    return this._researchService.getRun(org.id, id);
  }

  @Post('/:id/script')
  @CheckPolicies([AuthorizationActions.Create, Sections.RESEARCH])
  script(
    @GetOrgFromRequest() org: Organization,
    @Param('id') id: string,
    @Body() body: CreateResearchScriptDto
  ) {
    return this._researchService.createScript(org, id, body);
  }
}
