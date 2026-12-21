// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
import { Body, Controller, Get, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Organization } from '@prisma/client';
import { CheckPolicies } from '@postitza/backend/services/auth/permissions/permissions.ability';
import {
  AuthorizationActions,
  Sections,
} from '@postitza/backend/services/auth/permissions/permission.exception.class';
import { GetOrgFromRequest } from '@postitza/nestjs-libraries/user/org.from.request';
import { StudioService } from '@postitza/nestjs-libraries/studio/studio.service';
import {
  RenderStudioDto,
  StudioDraftDto,
  StudioMediaDto,
} from '@postitza/nestjs-libraries/dtos/studio/studio.dto';

@ApiTags('Studio')
@Controller('/studio')
export class StudioController {
  constructor(private readonly _studioService: StudioService) {}

  @Get('/sources')
  sources(@GetOrgFromRequest() org: Organization) {
    return this._studioService.listSources(org.id);
  }

  @Post('/transcribe')
  @CheckPolicies([AuthorizationActions.Create, Sections.AI])
  transcribe(@GetOrgFromRequest() org: Organization, @Body() body: StudioMediaDto) {
    return this._studioService.transcribe(org, body.mediaId);
  }

  @Post('/render')
  @CheckPolicies([AuthorizationActions.Create, Sections.POSTS_PER_MONTH])
  render(@GetOrgFromRequest() org: Organization, @Body() body: RenderStudioDto) {
    return this._studioService.render(org, body);
  }

  @Post('/draft')
  @CheckPolicies([AuthorizationActions.Create, Sections.POSTS_PER_MONTH])
  draft(@GetOrgFromRequest() org: Organization, @Body() body: StudioDraftDto) {
    return this._studioService.createDraft(org, body);
  }
}
