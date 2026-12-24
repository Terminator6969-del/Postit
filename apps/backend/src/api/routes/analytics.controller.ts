// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
import { Controller, Get, Param, Query } from '@nestjs/common';
import { Organization } from '@prisma/client';
import { GetOrgFromRequest } from '@postitza/nestjs-libraries/user/org.from.request';
import { ApiTags } from '@nestjs/swagger';
import { IntegrationService } from '@postitza/nestjs-libraries/database/prisma/integrations/integration.service';
import { PostsService } from '@postitza/nestjs-libraries/database/prisma/posts/posts.service';
import { CheckPolicies } from '@postitza/backend/services/auth/permissions/permissions.ability';
import {
  AuthorizationActions,
  Sections,
} from '@postitza/backend/services/auth/permissions/permission.exception.class';

@ApiTags('Analytics')
@Controller('/analytics')
export class AnalyticsController {
  constructor(
    private _integrationService: IntegrationService,
    private _postsService: PostsService
  ) {}

  @Get('/weekly-report')
  @CheckPolicies([AuthorizationActions.Create, Sections.WEEKLY_REPORT])
  async getWeeklyReport(
    @GetOrgFromRequest() org: Organization,
    @Query('offset') offset?: string
  ) {
    const parsed = Number(offset);
    const offsetMinutes = Number.isFinite(parsed)
      ? Math.max(-720, Math.min(840, parsed))
      : 120;
    return this._postsService.getWeeklyReport(org.id, offsetMinutes);
  }

  @Get('/:integration')
  @CheckPolicies([AuthorizationActions.Create, Sections.ANALYTICS])
  async getIntegration(
    @GetOrgFromRequest() org: Organization,
    @Param('integration') integration: string,
    @Query('date') date: string
  ) {
    return this._integrationService.checkAnalytics(org, integration, date);
  }

  @Get('/:integration/top-content')
  @CheckPolicies([AuthorizationActions.Create, Sections.ANALYTICS])
  async getTopContent(
    @GetOrgFromRequest() org: Organization,
    @Param('integration') integration: string,
    @Query('date') date: string
  ) {
    return this._integrationService.topContent(org, integration, date);
  }

  @Get('/post/:postId')
  @CheckPolicies([AuthorizationActions.Create, Sections.ANALYTICS])
  async getPostAnalytics(
    @GetOrgFromRequest() org: Organization,
    @Param('postId') postId: string,
    @Query('date') date: string
  ) {
    return this._postsService.checkPostAnalytics(org.id, postId, +date);
  }
}
